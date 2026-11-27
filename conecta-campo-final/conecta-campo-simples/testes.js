// Testes do Conecta Campos. Rodar: node testes.js
// Sobe o servidor em portas separadas com uma cópia do banco de demonstração (não mexe no seu data/db.json).

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawn } = require('child_process');
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const R = require('./js/regras.js');

const PORTA = 3999;
const URL_BASE = `http://localhost:${PORTA}`;
const BANCO = path.join(os.tmpdir(), `conecta-campo-teste-${Date.now()}.json`);
const INICIAL = JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'db-inicial.json'), 'utf8'));
let servidor;

const dia = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toLocaleDateString('sv-SE');
};
const maquinaDe = (dono, categoria) => INICIAL.maquinas.find((m) => m.donoId === dono && (!categoria || m.categoria === categoria));

function subirServidor(porta, env) {
  const processo = spawn(process.execPath, [path.join(__dirname, 'server.js')], { env: { ...process.env, PORT: porta, ...env }, stdio: 'pipe' });
  return new Promise((ok) => processo.stdout.once('data', () => ok(processo)));
}

async function chamar(metodo, rota, corpo, token, base = URL_BASE) {
  const r = await fetch(base + rota, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const texto = await r.text();
  let dados = null;
  try {
    dados = texto ? JSON.parse(texto) : null;
  } catch {
    dados = texto;
  }
  return { status: r.status, dados };
}

async function entrar(nome, senha = 'campo123', base = URL_BASE) {
  const r = await chamar('POST', '/api/entrar', { email: `${nome}@demo.conectacampo.app`, senha }, null, base);
  assert.equal(r.status, 200, `login de ${nome}`);
  return r.dados.token;
}

before(async () => {
  servidor = await subirServidor(PORTA, { BANCO });
});

after(() => {
  servidor.kill();
  fs.rmSync(BANCO, { force: true });
});

// ---------- Acesso e permissões ----------

test('senha errada não entra; token falsificado não vale', async () => {
  assert.equal((await chamar('POST', '/api/entrar', { email: 'joao@demo.conectacampo.app', senha: 'errada' })).status, 401);
  const falso = await chamar('GET', '/api/dados', null, 'u-ana.9999999999999.abc');
  assert.equal(falso.dados.usuario, null);
  const verdadeiro = await entrar('joao');
  const trocado = verdadeiro.replace('u-joao', 'u-ana');
  assert.equal((await chamar('GET', '/api/dados', null, trocado)).dados.usuario, null);
});

test('o banco e o código do servidor não podem ser baixados', async () => {
  for (const rota of ['/data/db.json', '/data/db-inicial.json', '/server.js', '/servidor/api.js', '/testes.js', '/../server.js', '/%2e%2e/server.js']) {
    assert.equal((await chamar('GET', rota)).status, 404, rota);
  }
  assert.equal((await chamar('GET', '/')).status, 200);
  assert.equal((await chamar('GET', '/img/maquinas/trator.jpg')).status, 200);
});

test('toda categoria tem foto', () => {
  for (const c of INICIAL.categorias) assert.ok(fs.existsSync(path.join(__dirname, 'img', 'maquinas', `${c.slug}.jpg`)), c.slug);
});

test('visitante vê máquinas, mas nenhum aluguel nem dado pessoal', async () => {
  const { dados } = await chamar('GET', '/api/dados');
  assert.equal(dados.usuario, null);
  assert.equal(dados.reservas.length, 0);
  assert.ok(dados.maquinas.length >= 60);
  for (const u of dados.usuarios) {
    assert.equal(u.email, undefined);
    assert.equal(u.telefone, undefined);
    assert.equal(u.senhaHash, undefined);
  }
});

test('cada usuário só vê os próprios aluguéis; admin vê tudo', async () => {
  for (const nome of ['joao', 'marta', 'ricardo', 'edson']) {
    const { dados } = await chamar('GET', '/api/dados', null, await entrar(nome));
    const eu = dados.usuario.id;
    assert.ok(dados.reservas.every((r) => r.locatarioId === eu || r.donoId === eu), `${nome} viu aluguel de outra pessoa`);
    assert.ok(!JSON.stringify(dados).includes('senhaHash'));
    assert.ok(dados.usuarios.filter((u) => u.email).every((u) => u.id === eu));
  }
  const admin = (await chamar('GET', '/api/dados', null, await entrar('ana', 'admin123'))).dados;
  assert.equal(admin.reservas.length, INICIAL.reservas.length);
  assert.equal(admin.usuarios.length, INICIAL.usuarios.length);
  assert.equal(admin.armazenamento, 'arquivo');
  assert.equal((await chamar('POST', '/api/admin/usuario', { usuarioId: 'u-marta', verificado: true }, await entrar('joao'))).status, 403);
});

// ---------- O caso principal: o produtor pede e o dono vê ----------

test('fluxo completo: produtor pede, dono vê e responde, até a avaliação', async () => {
  const joao = await entrar('joao');
  const edson = await entrar('edson');
  const marta = await entrar('marta');
  const maquina = maquinaDe('u-edson', 'pulverizador');

  const pedido = { maquinaId: maquina.id, inicio: dia(20), fim: dia(23), comOperador: false, entrega: false, pagamento: 'pix', valores: { total: 1 } };
  const criado = await chamar('POST', '/api/reservas', pedido, joao);
  assert.equal(criado.status, 201);
  const id = criado.dados.id;

  // O dono vê o pedido novo (com outro login)
  const visaoDono = (await chamar('GET', '/api/dados', null, edson)).dados;
  const doDono = visaoDono.reservas.find((r) => r.id === id);
  assert.ok(doDono, 'o dono não viu o pedido');
  assert.equal(doDono.status, 'aguardando_aceite');
  // Preço que vale é o do servidor (o valor falso foi ignorado) e bate com a regra
  assert.equal(doDono.valores.total, R.orcamento(maquina, pedido, INICIAL.config).total);
  // Telefone do dono ainda escondido para o João
  assert.equal((await chamar('GET', '/api/dados', null, joao)).dados.usuarios.find((u) => u.id === 'u-edson').telefone, undefined);

  // Outra pessoa não reserva os mesmos dias, nem mexe no pedido
  assert.equal((await chamar('POST', '/api/reservas', pedido, marta)).status, 409);
  assert.equal((await chamar('POST', `/api/reservas/${id}/acao`, { acao: 'cancelar' }, marta)).status, 404);
  assert.equal((await chamar('POST', `/api/reservas/${id}/acao`, { acao: 'aceitar' }, joao)).status, 409);
  assert.equal((await chamar('POST', `/api/reservas/${id}/acao`, { acao: 'cancelar' }, edson)).status, 409); // dono recusa, não cancela

  for (const acao of ['aceitar', 'entregar', 'devolver', 'concluir']) {
    assert.equal((await chamar('POST', `/api/reservas/${id}/acao`, { acao }, edson)).status, 204, acao);
  }
  const visaoJoao = (await chamar('GET', '/api/dados', null, joao)).dados;
  assert.equal(visaoJoao.reservas.find((x) => x.id === id).status, 'concluida');
  assert.ok(visaoJoao.usuarios.find((u) => u.id === 'u-edson').telefone);

  assert.equal((await chamar('POST', `/api/reservas/${id}/avaliar`, { nota: 5, comentario: 'Ótima' }, edson)).status, 404);
  assert.equal((await chamar('POST', `/api/reservas/${id}/avaliar`, { nota: 5, comentario: 'Ótima' }, joao)).status, 204);
  assert.equal((await chamar('POST', `/api/reservas/${id}/avaliar`, { nota: 4 }, joao)).status, 409);
});

test('o login continua valendo depois que o servidor reinicia', async () => {
  const banco = path.join(os.tmpdir(), `conecta-campo-reinicio-${Date.now()}.json`);
  const base = 'http://localhost:3998';
  let s = await subirServidor(3998, { BANCO: banco });
  const token = await entrar('joao', 'campo123', base);
  s.kill();
  s = await subirServidor(3998, { BANCO: banco });
  assert.equal((await chamar('GET', '/api/dados', null, token, base)).dados.usuario?.id, 'u-joao');
  s.kill();
  fs.rmSync(banco, { force: true });
});

test('não aluga a própria máquina nem datas no passado', async () => {
  const ricardo = await entrar('ricardo');
  const m = maquinaDe('u-ricardo');
  assert.equal((await chamar('POST', '/api/reservas', { maquinaId: m.id, inicio: dia(40), fim: dia(45), pagamento: 'pix' }, ricardo)).status, 409);
  assert.equal((await chamar('POST', '/api/reservas', { maquinaId: m.id, inicio: dia(-3), fim: dia(-1), pagamento: 'pix' }, await entrar('joao'))).status, 400);
});

test('dono só mexe nas próprias máquinas', async () => {
  const edson = await entrar('edson');
  assert.equal((await chamar('POST', `/api/maquinas/${maquinaDe('u-ricardo').id}/alternar`, {}, edson)).status, 404);
  const nova = { categoria: 'trator', marca: 'Valtra', modelo: 'T1', ano: 2022, municipio: 'Barreiras', diaria: 800, minDias: 1, revisadaEm: '2026-10-01', culturas: ['soja'], solos: ['franco'] };
  const criada = await chamar('POST', '/api/maquinas', nova, edson);
  assert.equal(criada.status, 201);
  assert.equal((await chamar('DELETE', `/api/maquinas/${criada.dados.id}`, null, await entrar('ricardo'))).status, 404);
  assert.equal((await chamar('DELETE', `/api/maquinas/${criada.dados.id}`, null, edson)).status, 204);
});

test('admin bloqueia conta, restaura a demonstração; cadastro novo funciona', async () => {
  const ana = await entrar('ana', 'admin123');
  assert.equal((await chamar('POST', '/api/admin/usuario', { usuarioId: 'u-marta', bloqueado: true }, ana)).status, 204);
  assert.equal((await chamar('POST', '/api/entrar', { email: 'marta@demo.conectacampo.app', senha: 'campo123' })).status, 403);
  const novo = await chamar('POST', '/api/cadastro', { nome: 'Teste da Silva', email: 'teste@exemplo.com', senha: 'abc123', telefone: '77 99999-0000', municipio: 'Barreiras' });
  assert.equal(novo.status, 201);
  assert.equal((await chamar('GET', '/api/dados', null, novo.dados.token)).dados.reservas.length, 0);

  assert.equal((await chamar('POST', '/api/admin/restaurar', {}, await entrar('joao'))).status, 403);
  assert.equal((await chamar('POST', '/api/admin/restaurar', {}, ana)).status, 204);
  const depois = (await chamar('GET', '/api/dados', null, ana)).dados;
  assert.equal(depois.usuarios.length, INICIAL.usuarios.length);
  assert.equal(depois.reservas.length, INICIAL.reservas.length);
  assert.ok(!depois.usuarios.find((u) => u.id === 'u-marta').bloqueado);
  // Datas dos aluguéis de exemplo acompanham o dia de hoje
  assert.equal(depois.reservas.find((r) => r.id === 'r-demo1').inicio, new Date(Date.now() + 3 * 86400000).toLocaleDateString('sv-SE', { timeZone: 'America/Bahia' }));
});

// ---------- Contas e distâncias ----------

test('distâncias conferem com valores conhecidos', () => {
  const cidade = (nome) => INICIAL.municipios.find((m) => m.nome === nome);
  const [lem, barreiras] = [cidade('Luís Eduardo Magalhães'), cidade('Barreiras')];
  const d = R.distanciaKm(lem.lat, lem.lng, barreiras.lat, barreiras.lng);
  assert.ok(d > 85 && d < 90, `LEM–Barreiras deu ${d} km (esperado ~88 km em linha reta)`);
  assert.equal(R.distanciaKm(lem.lat, lem.lng, lem.lat, lem.lng), 0);
  assert.equal(R.distanciaKm(0, 0, 0, 1), 111.2); // 1 grau no equador ≈ 111,2 km
});

test('filtro de km: toda cidade tem máquinas a até 30 km, e as da própria cidade nunca ficam de fora', () => {
  for (const cidade of INICIAL.municipios) {
    const daCidade = INICIAL.maquinas.filter((m) => m.municipio === cidade.nome);
    assert.ok(daCidade.length >= 5, `${cidade.nome} tem poucas máquinas`);
    for (const m of daCidade) {
      const km = R.distanciaKm(cidade.lat, cidade.lng, m.lat, m.lng);
      assert.ok(km <= 15, `${m.id} de ${cidade.nome} está a ${km} km do centro`);
    }
    // Quanto maior o raio, mais (ou igual) máquinas
    const ate = (raio) => INICIAL.maquinas.filter((m) => R.distanciaKm(cidade.lat, cidade.lng, m.lat, m.lng) <= raio).length;
    assert.ok(ate(30) <= ate(50) && ate(50) <= ate(100), cidade.nome);
  }
});

test('em todas as máquinas, a conta fecha: linhas somam o total e o dono recebe o certo', () => {
  const config = INICIAL.config;
  let contas = 0;
  for (const m of INICIAL.maquinas) {
    for (const comOperador of m.operadorCentavos ? [false, true] : [false]) {
      for (const entrega of m.fretePorKmCentavos ? [false, true] : [false]) {
        for (const pagamento of ['pix', 'cartao']) {
          const dias = Math.max(m.minDias, 3);
          const q = R.orcamento(m, { inicio: '2030-03-01', fim: `2030-03-${String(1 + dias).padStart(2, '0')}`, comOperador, entrega, distanciaKm: entrega ? 37.4 : 0, pagamento }, config);
          assert.ok(!q.erro, q.erro);
          const soma = q.linhas.reduce((s, [, v]) => s + v, 0);
          assert.equal(soma, q.total, `linhas ≠ total em ${m.id}`);
          assert.equal(q.diarias, dias * m.diariaCentavos);
          assert.equal(q.frete, entrega ? Math.round(2 * 37.4 * m.fretePorKmCentavos) : 0);
          assert.equal(q.repasseDono, q.diarias + q.operador + q.frete);
          assert.ok(q.desconto <= q.taxa, 'desconto maior que a taxa');
          assert.equal(q.caucao, Math.min(Math.round((q.diarias * (comOperador ? 1000 : 2000)) / 10000), 500000));
          contas++;
        }
      }
    }
  }
  assert.ok(contas > 200);
});

test('regras de preço e cancelamento com números redondos', () => {
  const config = INICIAL.config;
  const maquina = { diariaCentavos: 100000, operadorCentavos: 20000, fretePorKmCentavos: 1000, minDias: 1 };
  // 2 dias × R$ 1.000 = 2.000; taxa 5% = 100; caução 20% = 400; total 2.500 (cartão)
  const q = R.orcamento(maquina, { inicio: '2030-01-01', fim: '2030-01-03', pagamento: 'cartao' }, config);
  assert.equal(q.total, 250000);
  // Pix: 2% de 2.100 = 42
  assert.equal(R.orcamento(maquina, { inicio: '2030-01-01', fim: '2030-01-03', pagamento: 'pix' }, config).desconto, 4200);
  // Com operador: caução cai para 10%; operador 2 × 200 = 400
  const comOp = R.orcamento(maquina, { inicio: '2030-01-01', fim: '2030-01-03', comOperador: true, pagamento: 'cartao' }, config);
  assert.equal(comOp.caucao, 20000);
  assert.equal(comOp.total, 200000 + 40000 + 12000 + 20000);
  // Entrega a 10 km: 2 × 10 × R$ 10 = R$ 200
  assert.equal(R.orcamento(maquina, { inicio: '2030-01-01', fim: '2030-01-02', entrega: true, distanciaKm: 10, pagamento: 'cartao' }, config).frete, 20000);
  // Teto da caução
  assert.equal(R.orcamento({ ...maquina, diariaCentavos: 5000000 }, { inicio: '2030-01-01', fim: '2030-01-04', pagamento: 'pix' }, config).caucao, 500000);
  assert.ok(R.orcamento(maquina, { inicio: '2030-01-03', fim: '2030-01-01' }, config).erro);
  assert.ok(R.orcamento({ ...maquina, minDias: 3 }, { inicio: '2030-01-01', fim: '2030-01-02' }, config).erro);

  const reserva = { inicio: '2030-01-10', status: 'confirmada', diariaCentavos: 100000, valores: { ...q } };
  assert.equal(R.simularCancelamento(reserva, 'locatario', new Date('2030-01-01T07:00:00')).retido, 0); // 9 dias antes
  assert.equal(R.simularCancelamento(reserva, 'locatario', new Date('2030-01-09T00:00:00')).retido, 40000 + 10000); // 31 h: 20% + taxa
  assert.equal(R.simularCancelamento(reserva, 'locatario', new Date('2030-01-10T00:00:00')).retido, 50000 + 10000); // 7 h: meia diária + taxa
  assert.equal(R.simularCancelamento(reserva, 'dono', new Date('2030-01-10T00:00:00')).retido, 0);
  const s = R.simularCancelamento(reserva, 'locatario', new Date('2030-01-09T00:00:00'));
  assert.equal(s.devolvido + s.retido, q.total);
});

// ---------- Nuvem (Upstash) ----------

test('no Vercel com Upstash: o pedido do produtor aparece para o dono (mesmo banco na nuvem)', async () => {
  // Um "Upstash" de mentira, que entende GET e SET como o de verdade.
  const guardado = new Map();
  const falso = http.createServer((req, res) => {
    let corpo = '';
    req.on('data', (p) => (corpo += p));
    req.on('end', () => {
      assert.equal(req.headers.authorization, 'Bearer token-teste');
      const [cmd, chave, valor] = JSON.parse(corpo);
      const result = cmd === 'GET' ? guardado.get(chave) ?? null : (guardado.set(chave, valor), 'OK');
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ result }));
    });
  });
  await new Promise((ok) => falso.listen(3997, ok));
  const env = { KV_REST_API_URL: 'http://localhost:3997', KV_REST_API_TOKEN: 'token-teste', BANCO: '' };
  // Dois servidores separados (como duas funções do Vercel), usando a mesma nuvem
  const a = await subirServidor(3996, env);
  const b = await subirServidor(3995, env);
  try {
    const m = maquinaDe('u-ricardo', 'trator');
    const joao = await entrar('joao', 'campo123', 'http://localhost:3996');
    const criado = await chamar('POST', '/api/reservas', { maquinaId: m.id, inicio: dia(30), fim: dia(32), pagamento: 'pix' }, joao, 'http://localhost:3996');
    assert.equal(criado.status, 201);
    const ricardo = await entrar('ricardo', 'campo123', 'http://localhost:3995');
    const visto = (await chamar('GET', '/api/dados', null, ricardo, 'http://localhost:3995')).dados;
    assert.ok(visto.reservas.some((r) => r.id === criado.dados.id), 'o dono não viu o pedido feito no outro servidor');
    assert.equal(visto.armazenamento, undefined); // só o admin vê onde está guardado
    const ana = await entrar('ana', 'admin123', 'http://localhost:3995');
    assert.equal((await chamar('GET', '/api/dados', null, ana, 'http://localhost:3995')).dados.armazenamento, 'nuvem');
  } finally {
    a.kill();
    b.kill();
    falso.close();
  }
});

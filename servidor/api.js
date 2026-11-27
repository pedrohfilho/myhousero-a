// Toda a lógica do servidor: login, permissões, aluguéis, máquinas e administração.
// É usada por server.js (no seu computador) e por api/index.js (no Vercel).
// Cada pessoa só recebe o que pode ver: o admin vê tudo; o usuário vê só o que é dele.

const crypto = require('crypto');
const R = require('../js/regras.js');
const { escolherArmazenamento, bancoInicial } = require('./armazenamento.js');

const armazenamento = escolherArmazenamento();

// Segredo que assina o login. No Vercel, defina SEGREDO nas variáveis de ambiente (qualquer texto longo).
const SEGREDO =
  process.env.SEGREDO ||
  process.env.KV_REST_API_TOKEN ||
  process.env.UPSTASH_REDIS_REST_TOKEN ||
  // Sem nada configurado: chave fixa do projeto, igual em todas as cópias do servidor no Vercel.
  `conecta-campos-${process.env.VERCEL_PROJECT_ID || 'local'}`;
const VALIDADE_LOGIN_DIAS = 7;

// ---------- Senhas e login ----------
function gerarHash(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  return `${sal}:${crypto.scryptSync(senha, sal, 32).toString('hex')}`;
}
function senhaConfere(senha, guardado) {
  const [sal, hash] = String(guardado || '').split(':');
  if (!sal || !hash) return false;
  return crypto.timingSafeEqual(crypto.scryptSync(String(senha), sal, 32), Buffer.from(hash, 'hex'));
}
const assinar = (texto) => crypto.createHmac('sha256', SEGREDO).update(texto).digest('hex');

// Token = id do usuário + validade + assinatura. Ninguém consegue criar um sem o segredo.
function criarToken(usuarioId) {
  const corpo = `${usuarioId}.${Date.now() + VALIDADE_LOGIN_DIAS * 86400000}`;
  return `${corpo}.${assinar(corpo)}`;
}
function lerToken(token) {
  const partes = String(token || '').split('.');
  if (partes.length !== 3) return null;
  const [id, validade, assinatura] = partes;
  const esperada = assinar(`${id}.${validade}`);
  if (assinatura.length !== esperada.length || !crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(esperada))) return null;
  return Number(validade) > Date.now() ? id : null;
}

class Falha extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}

// ---------- O que cada pessoa pode ver ----------
const semSenha = ({ senhaHash, ...resto }) => resto;
const perfilPublico = (u) => ({ id: u.id, nome: u.nome, fazenda: u.fazenda, municipio: u.municipio, verificado: u.verificado });
const STATUS_SEM_CONTATO = ['aguardando_aceite', 'recusada', 'cancelada'];

function dadosVisiveis(db, eu) {
  const admin = eu?.papel === 'admin';
  const reservas = admin ? db.reservas : eu ? db.reservas.filter((r) => r.locatarioId === eu.id || r.donoId === eu.id) : [];
  const maquinas = db.maquinas.filter((m) => admin || m.status === 'publicada' || m.donoId === eu?.id);

  let usuarios;
  if (admin) usuarios = db.usuarios.map(semSenha);
  else {
    const ids = new Set([...maquinas.map((m) => m.donoId), ...reservas.flatMap((r) => [r.locatarioId, r.donoId])]);
    if (eu) ids.add(eu.id);
    usuarios = [...ids]
      .map((id) => db.usuarios.find((u) => u.id === id))
      .filter(Boolean)
      .map((u) => {
        if (u.id === eu?.id) return semSenha(u);
        // Telefone da outra parte só aparece depois que o dono aceita o pedido.
        const temContato = reservas.some((r) => (r.locatarioId === u.id || r.donoId === u.id) && !STATUS_SEM_CONTATO.includes(r.status));
        return temContato ? { ...perfilPublico(u), telefone: u.telefone } : perfilPublico(u);
      });
  }

  return {
    config: db.config,
    municipios: db.municipios,
    categorias: db.categorias,
    culturas: db.culturas,
    solos: db.solos,
    usuario: eu ? semSenha(eu) : null,
    usuarios,
    maquinas,
    reservas,
    // Agenda e avaliações são públicas, mas sem dados pessoais.
    ocupacoes: db.reservas.filter((r) => R.STATUS_ATIVOS.includes(r.status)).map((r) => ({ maquinaId: r.maquinaId, inicio: r.inicio, fim: r.fim })),
    avaliacoes: db.reservas
      .filter((r) => r.avaliacao)
      .map((r) => ({ maquinaId: r.maquinaId, ...r.avaliacao, autor: (db.usuarios.find((u) => u.id === r.locatarioId)?.nome || '').split(' ')[0] })),
    armazenamento: admin ? armazenamento.tipo : undefined,
  };
}

// ---------- Validações ----------
const DATA = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const texto = (v, max = 120) => String(v ?? '').trim().slice(0, max);
const hojeNaBahia = () => new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bahia' });
const novoId = (prefixo) => `${prefixo}-${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`;

function lerMaquina(c, db) {
  const centavos = (v) => (v === '' || v == null ? null : Math.round(Number(v) * 100));
  const mun = db.municipios.find((x) => x.nome === c.municipio);
  const dados = {
    categoria: texto(c.categoria),
    marca: texto(c.marca, 40),
    modelo: texto(c.modelo, 60),
    ano: Number(c.ano),
    potenciaCv: c.potenciaCv ? Number(c.potenciaCv) : null,
    horimetro: Number(c.horimetro || 0),
    gps: !!c.gps,
    pilotoAutomatico: !!c.pilotoAutomatico,
    revisadaEm: DATA.test(c.revisadaEm) ? c.revisadaEm : null,
    descricao: texto(c.descricao, 500),
    municipio: mun?.nome,
    diariaCentavos: centavos(c.diaria),
    operadorCentavos: centavos(c.operador) || null,
    fretePorKmCentavos: centavos(c.frete) || null,
    minDias: Number(c.minDias || 1),
    culturas: (Array.isArray(c.culturas) ? c.culturas : []).filter((s) => db.culturas.some((x) => x.slug === s)),
    solos: (Array.isArray(c.solos) ? c.solos : []).filter((s) => db.solos.some((x) => x.slug === s)),
  };
  if (!db.categorias.some((x) => x.slug === dados.categoria)) throw new Falha(400, 'Escolha o tipo de máquina.');
  if (!dados.marca || !dados.modelo) throw new Falha(400, 'Preencha a marca e o modelo.');
  if (!(dados.ano >= 1970 && dados.ano <= 2030)) throw new Falha(400, 'Ano inválido.');
  if (!mun) throw new Falha(400, 'Escolha a cidade.');
  if (!(dados.diariaCentavos > 0)) throw new Falha(400, 'Informe o preço por dia.');
  if (!(dados.minDias >= 1 && dados.minDias <= 30)) throw new Falha(400, 'Mínimo de dias deve ser de 1 a 30.');
  if (!dados.culturas.length || !dados.solos.length) throw new Falha(400, 'Marque pelo menos uma lavoura e um tipo de solo.');
  return { dados, mun };
}

// ---------- Rotas ----------
async function rotear(metodo, rota, corpo, token) {
  const db = await armazenamento.ler();
  const eu = db.usuarios.find((u) => u.id === lerToken(token) && !u.bloqueado) || null;
  const gravar = () => armazenamento.gravar(db);
  const exigirLogin = () => {
    if (!eu) throw new Falha(401, 'Entre na sua conta para continuar.');
  };
  const exigirAdmin = () => {
    exigirLogin();
    if (eu.papel !== 'admin') throw new Falha(403, 'Só a administração pode fazer isso.');
  };
  let p;

  // Entrar e criar conta
  if (metodo === 'POST' && rota === '/entrar') {
    const u = db.usuarios.find((x) => x.email === texto(corpo.email).toLowerCase());
    if (!u || !senhaConfere(corpo.senha, u.senhaHash)) throw new Falha(401, 'E-mail ou senha incorretos.');
    if (u.bloqueado) throw new Falha(403, 'Esta conta está bloqueada. Fale com a administração.');
    return [200, { token: criarToken(u.id) }];
  }
  if (metodo === 'POST' && rota === '/cadastro') {
    const u = {
      id: novoId('u'),
      nome: texto(corpo.nome, 80),
      email: texto(corpo.email).toLowerCase(),
      telefone: texto(corpo.telefone, 20),
      municipio: texto(corpo.municipio),
      tipo: corpo.tipo === 'terceirizador' ? 'terceirizador' : 'produtor',
      fazenda: texto(corpo.fazenda, 80),
      papel: 'usuario',
      verificado: false,
      prazoAceiteHoras: 8,
      criadoEm: new Date().toISOString(),
    };
    if (u.nome.length < 3) throw new Falha(400, 'Escreva seu nome completo.');
    if (!EMAIL.test(u.email)) throw new Falha(400, 'E-mail inválido.');
    if (String(corpo.senha || '').length < 6) throw new Falha(400, 'A senha precisa ter pelo menos 6 letras ou números.');
    if (u.telefone.replace(/\D/g, '').length < 10) throw new Falha(400, 'Telefone com DDD, por favor.');
    if (!db.municipios.some((m) => m.nome === u.municipio)) throw new Falha(400, 'Escolha sua cidade.');
    if (db.usuarios.some((x) => x.email === u.email)) throw new Falha(409, 'Este e-mail já tem conta. Use "Entrar".');
    u.senhaHash = gerarHash(String(corpo.senha));
    db.usuarios.push(u);
    await gravar();
    return [201, { token: criarToken(u.id) }];
  }

  if (metodo === 'GET' && rota === '/dados') return [200, dadosVisiveis(db, eu)];

  // Perfil
  if (metodo === 'PUT' && rota === '/perfil') {
    exigirLogin();
    const nome = texto(corpo.nome, 80);
    if (nome.length < 3) throw new Falha(400, 'Escreva seu nome completo.');
    if (!db.municipios.some((m) => m.nome === corpo.municipio)) throw new Falha(400, 'Escolha sua cidade.');
    const prazo = Number(corpo.prazoAceiteHoras);
    Object.assign(eu, {
      nome,
      fazenda: texto(corpo.fazenda, 80),
      telefone: texto(corpo.telefone, 20),
      municipio: corpo.municipio,
      prazoAceiteHoras: prazo >= 6 && prazo <= 10 ? prazo : eu.prazoAceiteHoras,
    });
    await gravar();
    return [204];
  }

  // Pedir aluguel (o preço é recalculado aqui; o valor mandado pelo navegador é ignorado)
  if (metodo === 'POST' && rota === '/reservas') {
    exigirLogin();
    if (eu.papel === 'admin') throw new Falha(403, 'A conta da administração não faz aluguéis.');
    const m = db.maquinas.find((x) => x.id === corpo.maquinaId && x.status === 'publicada');
    if (!m) throw new Falha(404, 'Máquina não encontrada.');
    if (m.donoId === eu.id) throw new Falha(409, 'Você não pode alugar a sua própria máquina.');
    if (!DATA.test(corpo.inicio) || !DATA.test(corpo.fim)) throw new Falha(400, 'Escolha as datas.');
    if (corpo.inicio < hojeNaBahia()) throw new Falha(400, 'A data de retirada já passou.');
    const entrega = !!corpo.entrega;
    const local = entrega ? db.municipios.find((x) => x.nome === corpo.local) : null;
    if (entrega && !local) throw new Falha(400, 'Escolha a cidade da entrega.');
    const pedido = {
      inicio: corpo.inicio,
      fim: corpo.fim,
      comOperador: !!corpo.comOperador,
      entrega,
      local: local?.nome ?? null,
      enderecoEntrega: entrega ? texto(corpo.enderecoEntrega, 120) : '',
      distanciaKm: local ? R.distanciaKm(local.lat, local.lng, m.lat, m.lng) : 0,
      pagamento: ['pix', 'cartao', 'boleto'].includes(corpo.pagamento) ? corpo.pagamento : 'pix',
    };
    const valores = R.orcamento(m, pedido, db.config);
    if (valores.erro) throw new Falha(400, valores.erro);
    const ocupada = db.reservas.some((r) => r.maquinaId === m.id && R.STATUS_ATIVOS.includes(r.status) && r.inicio < pedido.fim && pedido.inicio < r.fim);
    if (ocupada) throw new Falha(409, 'A máquina já está alugada nesses dias. Escolha outras datas.');
    const agora = new Date().toISOString();
    const reserva = {
      id: novoId('r'),
      maquinaId: m.id,
      donoId: m.donoId,
      locatarioId: eu.id,
      ...pedido,
      diariaCentavos: m.diariaCentavos,
      valores,
      status: 'aguardando_aceite',
      historico: [{ status: 'aguardando_aceite', em: agora, por: eu.id }],
      criadaEm: agora,
    };
    db.reservas.push(reserva);
    await gravar();
    return [201, { id: reserva.id }];
  }

  // Andamento do aluguel (aceitar, recusar, entregar, devolver, concluir, cancelar)
  if (metodo === 'POST' && (p = rota.match(/^\/reservas\/([\w-]+)\/acao$/))) {
    exigirLogin();
    const r = db.reservas.find((x) => x.id === p[1] && (x.locatarioId === eu.id || x.donoId === eu.id));
    if (!r) throw new Falha(404, 'Aluguel não encontrado.');
    const souDono = r.donoId === eu.id;
    const permitidas = R.acoesDaReserva(r, souDono, r.locatarioId === eu.id).map((a) => a[0]);
    if (!permitidas.includes(corpo.acao)) throw new Falha(409, 'Essa ação não está disponível agora.');
    if (corpo.acao === 'cancelar') r.cancelamento = R.simularCancelamento(r, souDono ? 'dono' : 'locatario', new Date());
    r.status = R.PROXIMO_STATUS[corpo.acao];
    r.historico.push({ status: r.status, em: new Date().toISOString(), por: eu.id });
    await gravar();
    return [204];
  }

  if (metodo === 'POST' && (p = rota.match(/^\/reservas\/([\w-]+)\/avaliar$/))) {
    exigirLogin();
    const r = db.reservas.find((x) => x.id === p[1] && x.locatarioId === eu.id);
    if (!r) throw new Falha(404, 'Aluguel não encontrado.');
    if (r.status !== 'concluida' || r.avaliacao) throw new Falha(409, 'Só dá para avaliar uma vez, depois de finalizado.');
    const nota = Number(corpo.nota);
    if (!(nota >= 1 && nota <= 5 && Number.isInteger(nota))) throw new Falha(400, 'Escolha de 1 a 5 estrelas.');
    r.avaliacao = { nota, comentario: texto(corpo.comentario, 300), em: new Date().toISOString() };
    await gravar();
    return [204];
  }

  // Máquinas do dono
  if (metodo === 'POST' && rota === '/maquinas') {
    exigirLogin();
    if (eu.papel === 'admin') throw new Falha(403, 'A conta da administração não anuncia máquinas.');
    const { dados, mun } = lerMaquina(corpo, db);
    const m = { id: novoId('m'), donoId: eu.id, ...dados, lat: mun.lat, lng: mun.lng, status: 'publicada', criadaEm: new Date().toISOString() };
    db.maquinas.push(m);
    await gravar();
    return [201, { id: m.id }];
  }
  if ((p = rota.match(/^\/maquinas\/([\w-]+)(\/alternar)?$/))) {
    exigirLogin();
    const m = db.maquinas.find((x) => x.id === p[1] && x.donoId === eu.id);
    if (!m) throw new Falha(404, 'Máquina não encontrada.');
    if (metodo === 'PUT' && !p[2]) {
      const { dados, mun } = lerMaquina(corpo, db);
      if (m.municipio !== mun.nome) Object.assign(dados, { lat: mun.lat, lng: mun.lng });
      Object.assign(m, dados);
    } else if (metodo === 'POST' && p[2]) {
      m.status = m.status === 'publicada' ? 'pausada' : 'publicada';
    } else if (metodo === 'DELETE' && !p[2]) {
      if (db.reservas.some((r) => r.maquinaId === m.id)) throw new Falha(409, 'Esta máquina já teve aluguéis e não pode ser apagada. Use "Pausar".');
      db.maquinas = db.maquinas.filter((x) => x.id !== m.id);
    } else throw new Falha(405, 'Método não permitido.');
    await gravar();
    return [204];
  }

  // Administração
  if (metodo === 'POST' && rota === '/admin/usuario') {
    exigirAdmin();
    const u = db.usuarios.find((x) => x.id === corpo.usuarioId);
    if (!u) throw new Falha(404, 'Usuário não encontrado.');
    if (u.papel === 'admin') throw new Falha(409, 'Não dá para mudar a conta da administração.');
    if ('verificado' in corpo) u.verificado = !!corpo.verificado;
    if ('bloqueado' in corpo) u.bloqueado = !!corpo.bloqueado;
    await gravar();
    return [204];
  }
  if (metodo === 'POST' && rota === '/admin/restaurar') {
    exigirAdmin();
    await armazenamento.gravar(bancoInicial());
    return [204];
  }

  throw new Falha(404, 'Endereço não encontrado.');
}

// Atende um pedido e devolve [status, dados]. Erros viram mensagem em português.
async function atender(metodo, rota, corpo, cabecalhoAutorizacao) {
  try {
    const token = String(cabecalhoAutorizacao || '').replace(/^Bearer /, '');
    return await rotear(metodo, rota, corpo || {}, token);
  } catch (e) {
    if (!(e instanceof Falha)) console.error(e);
    return [e.status || 500, { erro: e instanceof Falha ? e.message : 'Erro no servidor. Tente de novo.' }];
  }
}

// Lê o corpo JSON de um pedido HTTP do Node (o Vercel às vezes já entrega pronto em req.body).
function lerCorpo(req) {
  if (req.body && typeof req.body === 'object') return Promise.resolve(req.body);
  if (typeof req.body === 'string') return Promise.resolve(req.body ? JSON.parse(req.body) : {});
  return new Promise((ok, erro) => {
    let corpo = '';
    req.on('data', (parte) => {
      corpo += parte;
      if (corpo.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      try {
        ok(corpo ? JSON.parse(corpo) : {});
      } catch {
        ok({});
      }
    });
    req.on('error', erro);
  });
}

// Responde um pedido HTTP do Node para /api/... (usado pelos dois lados).
async function responderHttp(req, res, rota) {
  const corpo = req.method === 'GET' ? {} : await lerCorpo(req);
  const [status, dados] = await atender(req.method, rota, corpo, req.headers.authorization);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(dados === undefined ? '' : JSON.stringify(dados));
}

module.exports = { atender, responderHttp, armazenamento };

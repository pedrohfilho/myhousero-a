// Onde o banco (um JSON) fica guardado. Escolhe sozinho:
//  1. Upstash Redis (no Vercel, depois de conectar em Storage): todos veem os mesmos dados.
//  2. Arquivo data/db.json (no seu computador, com node server.js).
//  3. Pasta temporária (no Vercel sem o Upstash): funciona, mas some quando o Vercel reinicia a função.

const fs = require('fs');
const os = require('os');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const CHAVE = 'conecta-campo:db';

// Banco de demonstração. As datas dos aluguéis de exemplo andam junto com o calendário:
// um aluguel "daqui a 3 dias" continua sendo daqui a 3 dias, seja qual for o dia de hoje.
function bancoInicial() {
  const db = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data', 'db-inicial.json'), 'utf8'));
  const hoje = new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Bahia' });
  const dias = Math.round((new Date(hoje + 'T00:00:00Z') - new Date(db.dataBase + 'T00:00:00Z')) / 86400000);
  const mudarDia = (iso) => {
    const d = new Date(iso.length === 10 ? iso + 'T00:00:00Z' : iso);
    d.setUTCDate(d.getUTCDate() + dias);
    return iso.length === 10 ? d.toISOString().slice(0, 10) : d.toISOString();
  };
  for (const r of db.reservas) {
    r.inicio = mudarDia(r.inicio);
    r.fim = mudarDia(r.fim);
    r.criadaEm = mudarDia(r.criadaEm);
    r.historico.forEach((h) => (h.em = mudarDia(h.em)));
    if (r.avaliacao) r.avaliacao.em = mudarDia(r.avaliacao.em);
  }
  for (const m of db.maquinas) if (m.revisadaEm) m.revisadaEm = mudarDia(m.revisadaEm);
  db.dataBase = hoje;
  return db;
}

function emArquivo(arquivo, tipo) {
  return {
    tipo,
    async ler() {
      if (!fs.existsSync(arquivo)) {
        fs.mkdirSync(path.dirname(arquivo), { recursive: true });
        fs.writeFileSync(arquivo, JSON.stringify(bancoInicial(), null, 2));
      }
      return JSON.parse(fs.readFileSync(arquivo, 'utf8'));
    },
    async gravar(db) {
      fs.writeFileSync(arquivo, JSON.stringify(db, null, 2));
    },
  };
}

// Upstash Redis pela API REST (sem instalar nada): guarda o JSON inteiro numa chave.
function noUpstash(url, token) {
  const comando = async (...partes) => {
    const resposta = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(partes),
    });
    if (!resposta.ok) throw new Error(`Upstash respondeu ${resposta.status}`);
    return (await resposta.json()).result;
  };
  return {
    tipo: 'nuvem',
    async ler() {
      const texto = await comando('GET', CHAVE);
      if (texto) return JSON.parse(texto);
      const db = bancoInicial();
      await comando('SET', CHAVE, JSON.stringify(db));
      return db;
    },
    async gravar(db) {
      await comando('SET', CHAVE, JSON.stringify(db));
    },
  };
}

function escolherArmazenamento(env = process.env) {
  const url = env.KV_REST_API_URL || env.UPSTASH_REDIS_REST_URL;
  const token = env.KV_REST_API_TOKEN || env.UPSTASH_REDIS_REST_TOKEN;
  if (url && token) return noUpstash(url, token);
  if (env.BANCO) return emArquivo(env.BANCO, 'arquivo');
  if (env.VERCEL) return emArquivo(path.join(os.tmpdir(), 'conecta-campo-db.json'), 'temporario');
  return emArquivo(path.join(RAIZ, 'data', 'db.json'), 'arquivo');
}

module.exports = { escolherArmazenamento, bancoInicial };

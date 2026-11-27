// Servidor para rodar no seu computador. Sem dependências: só o Node.
// Rodar: node server.js  →  http://localhost:3000
// No Vercel ele não é usado: lá as páginas são servidas direto e o /api vai para api/index.js.

const http = require('http');
const fs = require('fs');
const path = require('path');
const { responderHttp, armazenamento } = require('./servidor/api.js');

const PORTA = process.env.PORT || 3000;
const RAIZ = __dirname;
const PASTAS_PUBLICAS = ['css', 'js', 'img'];
const TIPOS = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function responderArquivo(res, caminho) {
  const relativo = caminho === '/' ? 'index.html' : decodeURIComponent(caminho).replace(/^\/+/, '');
  const arquivo = path.normalize(path.join(RAIZ, relativo));
  const pasta = path.relative(RAIZ, arquivo).split(path.sep)[0];
  // Só a página e as pastas públicas. O banco e o código do servidor nunca são enviados.
  if (relativo !== 'index.html' && !PASTAS_PUBLICAS.includes(pasta)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
    return;
  }
  fs.readFile(arquivo, (erro, conteudo) => {
    if (erro) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Não encontrado');
      return;
    }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo).toLowerCase()] || 'application/octet-stream' });
    res.end(conteudo);
  });
}

http
  .createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://localhost');
    if (pathname.startsWith('/api/')) return responderHttp(req, res, pathname.slice(4));
    responderArquivo(res, pathname);
  })
  .listen(PORTA, () => console.log(`Conecta Campos rodando em http://localhost:${PORTA} (dados: ${armazenamento.tipo})`));

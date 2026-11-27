// Entrada do Vercel para tudo que começa com /api (o vercel.json manda tudo para cá).
// A lógica é a mesma do computador: servidor/api.js.

const { responderHttp } = require('../servidor/api.js');

module.exports = async (req, res) => {
  // O endereço original continua em req.url (ex.: /api/reservas/r-1/acao)
  const { pathname } = new URL(req.url, 'http://localhost');
  await responderHttp(req, res, pathname.replace(/^\/api/, '') || '/');
};

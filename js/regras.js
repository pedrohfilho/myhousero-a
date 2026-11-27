// Regras de negócio: preço, caução, distância, status e cancelamento.
// Todos os valores em centavos (inteiros), para não errar arredondamento.
// O mesmo arquivo roda no navegador (mostra o preço) e no servidor (o preço que vale).

const STATUS = {
  aguardando_aceite: 'Esperando o dono',
  recusada: 'Recusado pelo dono',
  confirmada: 'Aceito',
  em_transporte: 'A caminho',
  em_uso: 'Na fazenda',
  devolvida: 'Devolvida',
  concluida: 'Finalizado',
  cancelada: 'Cancelado',
};

// Status que ocupam a agenda da máquina.
const STATUS_ATIVOS = ['aguardando_aceite', 'confirmada', 'em_transporte', 'em_uso'];

// R$ 1.234,56
function reais(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function porcentagem(centavos, bps) {
  return Math.round((centavos * bps) / 10000);
}

function diasEntre(inicio, fim) {
  return Math.round((new Date(fim + 'T00:00:00') - new Date(inicio + 'T00:00:00')) / 86400000);
}

// Distância em linha reta (fórmula de Haversine), em km.
function distanciaKm(lat1, lng1, lat2, lng2) {
  const rad = (g) => (g * Math.PI) / 180;
  const a =
    Math.sin(rad(lat2 - lat1) / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2;
  return Math.round(6371 * 2 * Math.asin(Math.sqrt(a)) * 10) / 10;
}

/**
 * Orçamento da reserva.
 * - diárias (+ operador) (+ frete ida e volta: 2 × km × preço por km)
 * - taxa de serviço sobre tudo isso
 * - desconto Pix sai da taxa (o dono sempre recebe diárias + operador + frete)
 * - caução: 10% das diárias com operador, 20% sem, teto de R$ 5.000
 * Devolve { erro } quando o pedido não é válido.
 */
function orcamento(maquina, pedido, config) {
  const dias = diasEntre(pedido.inicio, pedido.fim);
  if (!pedido.inicio || !pedido.fim || isNaN(dias)) return { erro: 'Escolha as datas de retirada e devolução.' };
  if (dias < 1) return { erro: 'A devolução precisa ser depois da retirada.' };
  if (dias > 90) return { erro: 'O período máximo é de 90 diárias.' };
  if (dias < maquina.minDias) return { erro: `Esta máquina exige no mínimo ${maquina.minDias} diárias.` };
  if (pedido.comOperador && maquina.operadorCentavos == null) return { erro: 'O dono não oferece operador.' };

  let frete = 0;
  if (pedido.entrega) {
    if (maquina.fretePorKmCentavos == null) return { erro: 'Esta máquina é só para retirada.' };
    if (pedido.distanciaKm > config.raioMaxKm) return { erro: `O local fica a ${pedido.distanciaKm} km; o máximo é ${config.raioMaxKm} km.` };
    frete = Math.round(2 * pedido.distanciaKm * maquina.fretePorKmCentavos);
  }

  const diarias = dias * maquina.diariaCentavos;
  const operador = pedido.comOperador ? dias * maquina.operadorCentavos : 0;
  const base = diarias + operador + frete;
  const taxa = porcentagem(base, config.taxaBps);
  const subtotal = base + taxa;
  const desconto = pedido.pagamento === 'pix' ? Math.min(porcentagem(subtotal, config.descontoPixBps), taxa) : 0;
  const caucaoBps = pedido.comOperador ? config.caucaoComOperadorBps : config.caucaoSemOperadorBps;
  const caucao = Math.min(porcentagem(diarias, caucaoBps), config.tetoCaucaoCentavos);
  const total = subtotal - desconto + caucao;

  const linhas = [[`Aluguel (${dias} ${dias > 1 ? 'dias' : 'dia'} × ${reais(maquina.diariaCentavos)})`, diarias]];
  if (operador) linhas.push([`Operador (${dias} × ${reais(maquina.operadorCentavos)})`, operador]);
  if (pedido.entrega) linhas.push([`Entrega e busca da máquina (${String(pedido.distanciaKm).replace('.', ',')} km)`, frete]);
  linhas.push([`Taxa de serviço (${config.taxaBps / 100}%)`, taxa]);
  if (desconto) linhas.push([`Desconto Pix (${config.descontoPixBps / 100}%)`, -desconto]);
  linhas.push([`Caução (volta para você no fim)`, caucao]);

  return { dias, diarias, operador, frete, taxa, desconto, caucao, total, repasseDono: base, linhas };
}

// Início da locação: dia da retirada às 07:00.
function inicioLocacao(reserva) {
  return new Date(reserva.inicio + 'T07:00:00');
}

/**
 * Cancelamento:
 * - antes do dono aceitar, ou cancelado pelo dono: devolve tudo
 * - 48 h ou mais antes: devolve tudo
 * - entre 24 h e 48 h: retém 20% das diárias + taxa
 * - menos de 24 h ou prancha já saiu: retém metade da 1ª diária + frete de ida + taxa
 */
function simularCancelamento(reserva, quem, agora = new Date()) {
  const v = reserva.valores;
  const horas = (inicioLocacao(reserva) - agora) / 3600000;
  const taxaPaga = v.taxa - v.desconto;
  let faixa;
  let retido = 0;

  if (reserva.status === 'aguardando_aceite') faixa = 'Antes do aceite do dono: devolução integral';
  else if (quem === 'dono') faixa = 'Cancelado pelo dono: devolução integral';
  else if (reserva.status === 'em_transporte' || horas < 24) {
    faixa = 'Em cima da hora (menos de 24 h ou prancha já saiu)';
    retido = Math.min(v.diarias, porcentagem(reserva.diariaCentavos, 5000)) + taxaPaga;
    if (reserva.status === 'em_transporte') retido += Math.round(v.frete / 2);
  } else if (horas < 48) {
    faixa = 'Tardio (entre 24 h e 48 h antes)';
    retido = porcentagem(v.diarias, 2000) + taxaPaga;
  } else faixa = 'Gratuito (48 h ou mais antes)';

  return { faixa, retido, devolvido: v.total - retido };
}

// Próximas ações possíveis, por quem está vendo a reserva.
function acoesDaReserva(reserva, souDono, souLocatario) {
  const a = [];
  const s = reserva.status;
  if (souDono && s === 'aguardando_aceite') a.push(['aceitar', 'Aceitar o pedido'], ['recusar', 'Recusar o pedido']);
  if (souDono && s === 'confirmada' && reserva.entrega) a.push(['prancha', 'A máquina saiu para entrega']);
  if (souDono && (s === 'confirmada' || s === 'em_transporte')) a.push(['entregar', 'A máquina foi entregue']);
  if (souDono && s === 'em_uso') a.push(['devolver', 'A máquina voltou']);
  if (souDono && s === 'devolvida') a.push(['concluir', 'Está tudo certo, finalizar']);
  // Pedido novo: o dono recusa (não cancela); depois do aceite, os dois podem cancelar.
  if ((souLocatario && s === 'aguardando_aceite') || ((souDono || souLocatario) && ['confirmada', 'em_transporte'].includes(s))) a.push(['cancelar', 'Cancelar o aluguel']);
  return a;
}

const PROXIMO_STATUS = {
  aceitar: 'confirmada',
  recusar: 'recusada',
  prancha: 'em_transporte',
  entregar: 'em_uso',
  devolver: 'devolvida',
  concluir: 'concluida',
  cancelar: 'cancelada',
};

// No servidor (Node), o arquivo é carregado com require().
if (typeof module !== 'undefined') {
  module.exports = { STATUS, STATUS_ATIVOS, PROXIMO_STATUS, orcamento, simularCancelamento, acoesDaReserva, distanciaKm, diasEntre };
}

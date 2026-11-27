// Telas de aluguel: "Meus aluguéis" (o que eu aluguei) e a página de um aluguel, com o passo a passo.

function telaAlugueis(app) {
  const eu = Dados.eu;
  const lista = Dados.d.reservas.filter((r) => r.locatarioId === eu.id).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  const andamento = lista.filter((r) => !['concluida', 'recusada', 'cancelada'].includes(r.status));
  const encerrados = lista.filter((r) => !andamento.includes(r));

  app.innerHTML = `
    <h1>Meus aluguéis</h1>
    <p class="muted">As máquinas que você pediu para alugar.</p>
    ${lista.length ? '' : `<div class="vazio"><p>Você ainda não alugou nenhuma máquina.</p><a class="btn" href="#/">Procurar máquinas</a></div>`}
    ${andamento.length ? `<h2 class="subtitulo">Em andamento</h2><div class="lista">${andamento.map((r) => cartaoReserva(r, false)).join('')}</div>` : ''}
    ${encerrados.length ? `<h2 class="subtitulo">Encerrados</h2><div class="lista">${encerrados.map((r) => cartaoReserva(r, false)).join('')}</div>` : ''}`;
}

// Cartão de um aluguel em lista. "comoDono" muda o texto do próximo passo.
function cartaoReserva(r, comoDono) {
  const m = Dados.maquina(r.maquinaId);
  const outro = Dados.usuario(comoDono ? r.locatarioId : r.donoId);
  return `<a class="cartao-reserva ${r.status === 'aguardando_aceite' && comoDono ? 'destaque' : ''}" href="#/reserva/${r.id}">
    <div class="miniatura">${m ? fotoMaquina(m) : ''}</div>
    <div class="cartao-reserva-corpo">
      <div class="linha-topo"><strong>${esc(m ? `${m.marca} ${m.modelo}` : 'Máquina')}</strong>${etiquetaStatus(r.status)}</div>
      <p class="muted">${dataCurta(r.inicio)} até ${dataCurta(r.fim)} · ${brl(r.valores.total)}</p>
      <p class="muted">${comoDono ? 'Cliente' : 'Dono'}: ${esc(outro?.fazenda || outro?.nome || '—')}</p>
      <p class="proximo">${icone('relogio')} ${proximoPasso(r, comoDono)}</p>
    </div>
  </a>`;
}

function proximoPasso(r, souDono) {
  const textos = {
    aguardando_aceite: souDono ? 'Responda: aceitar ou recusar o pedido.' : 'Esperando o dono responder.',
    confirmada: souDono
      ? r.entrega ? 'Leve a máquina até a fazenda no dia combinado.' : 'Entregue a máquina quando o cliente vier buscar.'
      : r.entrega ? 'O dono vai levar a máquina no dia combinado.' : 'Busque a máquina no dia combinado.',
    em_transporte: 'A máquina está a caminho da fazenda.',
    em_uso: souDono ? 'Quando a máquina voltar, marque aqui.' : 'Bom trabalho! Combine a devolução com o dono.',
    devolvida: souDono ? 'Confira a máquina e finalize.' : 'O dono vai conferir a máquina e devolver a caução.',
    concluida: !souDono && !r.avaliacao ? 'Finalizado. Conte como foi!' : 'Aluguel finalizado.',
    recusada: souDono ? 'Você recusou este pedido.' : 'O dono não pôde aceitar. Seu dinheiro volta todo.',
    cancelada: 'Aluguel cancelado.',
  };
  return textos[r.status];
}

const PASSOS = [
  ['aguardando_aceite', 'Pedido'],
  ['confirmada', 'Aceito'],
  ['em_uso', 'Na fazenda'],
  ['devolvida', 'Devolvida'],
  ['concluida', 'Finalizado'],
];
const POSICAO_PASSO = { aguardando_aceite: 0, confirmada: 1, em_transporte: 1, em_uso: 2, devolvida: 3, concluida: 4 };

function linhaDosPassos(r) {
  if (!(r.status in POSICAO_PASSO)) return '';
  const atual = POSICAO_PASSO[r.status];
  return `<ol class="passos">${PASSOS.map(([, rotulo], i) => `<li class="${i < atual ? 'feito' : i === atual ? 'atual' : ''}"><span>${i < atual ? icone('check') : i + 1}</span>${rotulo}</li>`).join('')}</ol>`;
}

function telaReserva(app, id) {
  const eu = Dados.eu;
  const r = Dados.reserva(id);
  if (!r) return telaNaoEncontrada(app);

  const m = Dados.maquina(r.maquinaId);
  const dono = Dados.usuario(r.donoId);
  const cliente = Dados.usuario(r.locatarioId);
  const souDono = eu.id === r.donoId;
  const souCliente = eu.id === r.locatarioId;
  const acoes = acoesDaReserva(r, souDono, souCliente);
  const outro = souDono ? cliente : dono;
  const voltar = Dados.admin ? '#/admin/reservas' : souDono ? '#/minhas-maquinas' : '#/alugueis';
  const v = r.valores;

  app.innerHTML = `
    <a href="${voltar}" class="voltar">${icone('voltar')} Voltar</a>
    <div class="cabeca-reserva">
      <div class="miniatura">${m ? fotoMaquina(m) : ''}</div>
      <div>
        ${etiquetaStatus(r.status)}
        <h1>${esc(m ? `${m.marca} ${m.modelo}` : 'Máquina')}</h1>
        <p class="muted">${dataCurta(r.inicio)} até ${dataCurta(r.fim)} · ${v.dias} ${v.dias > 1 ? 'dias' : 'dia'}</p>
      </div>
    </div>
    ${linhaDosPassos(r)}
    ${['recusada', 'cancelada'].includes(r.status) ? `<p class="alerta">${proximoPasso(r, souDono)}${r.cancelamento ? ` Devolvido: <strong>${brl(r.cancelamento.devolvido)}</strong>. Retido: <strong>${brl(r.cancelamento.retido)}</strong>.` : ''}</p>` : ''}

    <div class="duas-colunas largo">
      <section>
        ${acoes.length && !Dados.admin ? `<div class="caixa-acao">
          <h2>${icone('relogio')} ${proximoPasso(r, souDono)}</h2>
          ${r.status === 'aguardando_aceite' && souDono ? `<p>Responda em até ${dono?.prazoAceiteHoras || 8} horas. Se recusar, o cliente recebe o dinheiro de volta.</p>` : ''}
          <div class="botoes-acao">${acoes.map(([acao, rotulo]) => `<button class="btn ${['cancelar', 'recusar'].includes(acao) ? 'btn-perigo' : ''}" data-acao="${acao}">${rotulo}</button>`).join('')}</div>
        </div>` : ''}
        ${r.status === 'concluida' && souCliente && !r.avaliacao ? formAvaliacao() : ''}
        ${r.avaliacao ? `<div class="bloco"><h2>Avaliação do cliente</h2><p class="avaliacao"><span class="estrelas">${'★'.repeat(r.avaliacao.nota)}${'☆'.repeat(5 - r.avaliacao.nota)}</span> ${esc(r.avaliacao.comentario)}</p></div>` : ''}

        <div class="bloco">
          <h2>Detalhes</h2>
          <dl class="ficha">
            <dt>Cliente</dt><dd>${esc(cliente?.nome)}</dd>
            <dt>Dono</dt><dd>${esc(dono?.fazenda || dono?.nome)}</dd>
            <dt>Operador</dt><dd>${r.comOperador ? 'Sim, o dono manda' : 'Não'}</dd>
            <dt>Entrega</dt><dd>${r.entrega ? `Na fazenda em ${esc(r.local)} (${String(r.distanciaKm).replace('.', ',')} km)${r.enderecoEntrega ? ` · ${esc(r.enderecoEntrega)}` : ''}` : 'O cliente busca'}</dd>
            <dt>Pagamento</dt><dd>${{ pix: 'Pix', cartao: 'Cartão', boleto: 'Boleto' }[r.pagamento]} (teste)</dd>
          </dl>
        </div>

        ${outro && (souDono || souCliente) ? `<div class="bloco">
          <h2>Contato</h2>
          ${outro.telefone
            ? `<a class="btn btn-sec" href="tel:${esc(outro.telefone.replace(/\D/g, ''))}">${icone('telefone')} Ligar para ${esc(primeiroNome(outro.nome))} · ${esc(outro.telefone)}</a>`
            : `<p class="muted">O telefone aparece aqui quando o dono aceitar o pedido.</p>`}
        </div>` : ''}

        <div class="bloco">
          <h2>O que aconteceu</h2>
          <ol class="tempo">
            ${r.historico.map((h) => `<li><strong>${STATUS[h.status]}</strong><span class="muted">${dataBR(h.em)} · ${esc(primeiroNome(Dados.usuario(h.por)?.nome))}</span></li>`).join('')}
          </ol>
        </div>
      </section>
      <section>
        <div class="bloco">
          ${resumoValores(v, souDono ? 'O cliente pagou' : 'Você pagou')}
          ${souDono || Dados.admin ? `<p class="dica">${icone('dinheiro')} O dono recebe <strong>${brl(v.repasseDono)}</strong> depois da entrega da máquina.</p>` : ''}
        </div>
      </section>
    </div>`;

  app.querySelectorAll('[data-acao]').forEach((b) =>
    b.addEventListener('click', async () => {
      const acao = b.dataset.acao;
      if (acao === 'cancelar') {
        const sim = simularCancelamento(r, souDono ? 'dono' : 'locatario');
        const texto = `Cancelar este aluguel?\n\n${sim.faixa}\nVolta para o cliente: ${brl(sim.devolvido)}\nFica retido: ${brl(sim.retido)}`;
        if (!confirm(texto)) return;
      }
      if (acao === 'recusar' && !confirm('Recusar este pedido? O cliente recebe todo o dinheiro de volta.')) return;
      if (acao === 'concluir' && !confirm('A máquina voltou sem problema? Ao finalizar, a caução volta para o cliente.')) return;
      b.disabled = true;
      const ok = await executar('POST', `/reservas/${r.id}/acao`, { acao }, 'Pronto! Aluguel atualizado.');
      if (ok) telaReserva(app, id);
      else b.disabled = false;
    }),
  );

  const formAval = app.querySelector('#form-avaliacao');
  formAval?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const nota = formAval.querySelector('[name="nota"]:checked')?.value;
    if (!nota) return avisar('Toque nas estrelas para dar a nota.', 'erro');
    const ok = await executar('POST', `/reservas/${r.id}/avaliar`, { nota: Number(nota), comentario: formAval.comentario.value }, 'Obrigado pela avaliação!');
    if (ok) telaReserva(app, id);
  });
}

function formAvaliacao() {
  return `<form id="form-avaliacao" class="caixa-acao">
    <h2>${icone('estrela')} Como foi a máquina?</h2>
    <div class="estrelas-escolha">
      ${[5, 4, 3, 2, 1].map((n) => `<input type="radio" name="nota" id="nota${n}" value="${n}"><label for="nota${n}" title="${n} estrela${n > 1 ? 's' : ''}">★</label>`).join('')}
    </div>
    <label>Quer contar algo? (opcional)<textarea name="comentario" rows="2" maxlength="300"></textarea></label>
    <button class="btn">Enviar avaliação</button>
  </form>`;
}

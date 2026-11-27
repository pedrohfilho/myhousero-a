// Telas da administração: vê todos os usuários, máquinas e aluguéis.

function telaAdmin(app) {
  const d = Dados.d;
  const ativos = d.reservas.filter((r) => !['recusada', 'cancelada'].includes(r.status));
  const receita = ativos.reduce((s, r) => s + r.valores.taxa - r.valores.desconto, 0);
  const movimentado = ativos.reduce((s, r) => s + r.valores.total - r.valores.caucao, 0);
  const esperando = d.reservas.filter((r) => r.status === 'aguardando_aceite');

  app.innerHTML = `
    <h1>Painel da administração</h1>
    <p class="muted">Visão geral de todo o sistema.</p>
    ${avisoArmazenamento(d.armazenamento)}
    <div class="numeros">
      <a class="numero" href="#/admin/usuarios">${icone('grupo')}<strong>${d.usuarios.length}</strong><span>usuários</span></a>
      <a class="numero" href="#/admin/maquinas">${icone('trator')}<strong>${d.maquinas.filter((m) => m.status === 'publicada').length}</strong><span>máquinas na busca</span></a>
      <a class="numero" href="#/admin/reservas">${icone('calendario')}<strong>${d.reservas.length}</strong><span>aluguéis</span></a>
      <div class="numero">${icone('dinheiro')}<strong>${brlCurto(Math.round(movimentado / 100) * 100)}</strong><span>movimentado</span></div>
      <div class="numero">${icone('dinheiro')}<strong>${brl(receita)}</strong><span>ganho da plataforma</span></div>
    </div>
    <h2 class="subtitulo">Pedidos esperando o dono (${esperando.length})</h2>
    <div class="lista">${esperando.length ? esperando.map((r) => cartaoReservaAdmin(r)).join('') : '<p class="vazio">Nenhum pedido parado.</p>'}</div>
    <h2 class="subtitulo">Apresentação</h2>
    <div class="bloco">
      <p>Antes de apresentar, você pode voltar tudo para o começo: apaga os pedidos, contas e máquinas criados nos testes.</p>
      <button class="btn btn-perigo" id="restaurar">Voltar aos dados de demonstração</button>
    </div>`;

  app.querySelector('#restaurar').addEventListener('click', async () => {
    if (!confirm('Apagar tudo o que foi feito nos testes e voltar aos dados de demonstração?')) return;
    if (await executar('POST', '/admin/restaurar', {}, 'Dados de demonstração restaurados.')) telaAdmin(app);
  });
}

// Diz onde os dados estão guardados (no Vercel, avisa se falta conectar o Upstash).
function avisoArmazenamento(tipo) {
  if (tipo === 'nuvem') return `<p class="dica">${icone('check')} Dados salvos na nuvem: todo mundo vê os mesmos pedidos.</p>`;
  if (tipo === 'temporario') return '<p class="alerta">Os dados estão guardados só de forma temporária e podem sumir. No Vercel, conecte o <strong>Upstash Redis</strong> em Storage (veja o README).</p>';
  return `<p class="dica">${icone('check')} Dados salvos no arquivo data/db.json deste computador.</p>`;
}

function cartaoReservaAdmin(r) {
  const m = Dados.maquina(r.maquinaId);
  const cliente = Dados.usuario(r.locatarioId);
  const dono = Dados.usuario(r.donoId);
  return `<a class="cartao-reserva" href="#/reserva/${r.id}">
    <div class="miniatura">${m ? fotoMaquina(m) : ''}</div>
    <div class="cartao-reserva-corpo">
      <div class="linha-topo"><strong>${esc(m ? `${m.marca} ${m.modelo}` : 'Máquina')}</strong>${etiquetaStatus(r.status)}</div>
      <p class="muted">${dataCurta(r.inicio)} até ${dataCurta(r.fim)} · ${brl(r.valores.total)}</p>
      <p class="muted">Cliente: ${esc(cliente?.nome)} · Dono: ${esc(dono?.fazenda || dono?.nome)}</p>
    </div>
  </a>`;
}

function telaAdminUsuarios(app) {
  const d = Dados.d;
  const busca = sessionStorage.getItem('cc_busca_usuario') || '';
  app.innerHTML = `
    <h1>Usuários</h1>
    <p class="muted">Dê o selo de verificado para quem teve os documentos conferidos. Bloqueie contas com problema.</p>
    <input type="search" id="busca" placeholder="Procurar por nome ou e-mail" value="${esc(busca)}" class="busca">
    <div class="lista" id="lista-usuarios"></div>`;

  const desenhar = () => {
    const termo = app.querySelector('#busca').value.trim().toLowerCase();
    sessionStorage.setItem('cc_busca_usuario', termo);
    const lista = d.usuarios.filter((u) => !termo || u.nome.toLowerCase().includes(termo) || u.email.includes(termo));
    app.querySelector('#lista-usuarios').innerHTML = lista.map((u) => {
      const maquinas = d.maquinas.filter((m) => m.donoId === u.id).length;
      const alugueis = d.reservas.filter((r) => r.locatarioId === u.id).length;
      const admin = u.papel === 'admin';
      return `<div class="linha-usuario ${u.bloqueado ? 'bloqueado' : ''}">
        <span class="avatar">${esc(u.nome.charAt(0))}</span>
        <div class="usuario-info">
          <strong>${esc(u.nome)}</strong> ${admin ? '<span class="status status-em_uso">Admin</span>' : ''}${u.bloqueado ? '<span class="status status-cancelada">Bloqueado</span>' : ''}
          <p class="muted">${esc(u.email)} · ${esc(u.telefone)} · ${esc(u.municipio)}</p>
          <p class="muted">${maquinas} máquina(s) anunciada(s) · ${alugueis} aluguel(éis) feito(s)</p>
        </div>
        ${admin ? '' : `<div class="usuario-acoes">
          <label class="check"><input type="checkbox" data-selo="${u.id}" ${u.verificado ? 'checked' : ''}> Verificado</label>
          <button class="btn btn-sec pequeno" data-bloquear="${u.id}">${u.bloqueado ? 'Desbloquear' : 'Bloquear'}</button>
        </div>`}
      </div>`;
    }).join('') || '<p class="vazio">Ninguém encontrado.</p>';

    app.querySelectorAll('[data-selo]').forEach((c) =>
      c.addEventListener('change', async () => {
        if (await executar('POST', '/admin/usuario', { usuarioId: c.dataset.selo, verificado: c.checked }, c.checked ? 'Selo de verificado dado.' : 'Selo retirado.')) desenhar();
      }),
    );
    app.querySelectorAll('[data-bloquear]').forEach((b) =>
      b.addEventListener('click', async () => {
        const u = Dados.usuario(b.dataset.bloquear);
        if (!u.bloqueado && !confirm(`Bloquear ${u.nome}? A pessoa não vai conseguir entrar.`)) return;
        if (await executar('POST', '/admin/usuario', { usuarioId: u.id, bloqueado: !u.bloqueado }, u.bloqueado ? 'Conta liberada.' : 'Conta bloqueada.')) desenhar();
      }),
    );
  };
  app.querySelector('#busca').addEventListener('input', desenhar);
  desenhar();
}

function telaAdminMaquinas(app) {
  const d = Dados.d;
  app.innerHTML = `
    <h1>Todas as máquinas</h1>
    <p class="muted">${d.maquinas.length} anúncios no total.</p>
    <div class="tabela-rolagem"><table class="tabela">
      <thead><tr><th>Máquina</th><th>Tipo</th><th>Dono</th><th>Cidade</th><th>Por dia</th><th>Aluguéis</th><th>Situação</th></tr></thead>
      <tbody>${d.maquinas.map((m) => `<tr>
        <td><a href="#/maquina/${m.id}">${esc(m.marca)} ${esc(m.modelo)}</a></td>
        <td>${esc(Dados.nomeCategoria(m.categoria))}</td>
        <td>${esc(Dados.usuario(m.donoId)?.nome)}</td>
        <td>${esc(m.municipio)}</td>
        <td>${brlCurto(m.diariaCentavos)}</td>
        <td>${d.reservas.filter((r) => r.maquinaId === m.id).length}</td>
        <td>${m.status === 'publicada' ? 'Na busca' : 'Pausada'}</td>
      </tr>`).join('')}</tbody>
    </table></div>`;
}

function telaAdminReservas(app) {
  const d = Dados.d;
  const filtro = sessionStorage.getItem('cc_admin_status') || '';
  const lista = d.reservas.filter((r) => !filtro || r.status === filtro).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  app.innerHTML = `
    <h1>Todos os aluguéis</h1>
    <label>Mostrar<select id="filtro-status"><option value="">Todos (${d.reservas.length})</option>
      ${Object.entries(STATUS).map(([s, rotulo]) => `<option value="${s}" ${s === filtro ? 'selected' : ''}>${rotulo} (${d.reservas.filter((r) => r.status === s).length})</option>`).join('')}
    </select></label>
    <div class="lista">${lista.length ? lista.map(cartaoReservaAdmin).join('') : '<p class="vazio">Nenhum aluguel.</p>'}</div>`;
  app.querySelector('#filtro-status').addEventListener('change', (e) => {
    sessionStorage.setItem('cc_admin_status', e.target.value);
    telaAdminReservas(app);
  });
}

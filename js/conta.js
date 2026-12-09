// Telas de conta: entrar, criar conta, perfil e "Minhas máquinas" (pedidos recebidos e anúncios).

// Contas de teste mostradas na tela de entrar (toque e entra). Senhas só de demonstração.
// Uma conta de cada tipo de usuário.
const CONTAS_TESTE = [
  { nome: 'João', email: 'joao@demo.conectacampo.app', senha: 'campo123', papel: 'Produtor', icone: 'folha' },
  { nome: 'Ricardo', email: 'ricardo@demo.conectacampo.app', senha: 'campo123', papel: 'Dono de máquina', icone: 'trator' },
  { nome: 'Edson', email: 'edson@demo.conectacampo.app', senha: 'campo123', papel: 'Prestador de serviço', icone: 'ferramenta' },
  { nome: 'Ana', email: 'ana@demo.conectacampo.app', senha: 'admin123', papel: 'Administração', icone: 'painel' },
];

function exigirLogin(app) {
  sessionStorage.setItem('cc_depois_entrar', location.hash);
  telaEntrar(app);
}

function telaEntrar(app) {
  app.innerHTML = `
    <div class="tela-entrar">
      <header class="entrar-topo">
        <h1><img class="logo" src="img/logo.png" alt="Conecta Campos — aluguel de maquinário agrícola" width="552" height="552"></h1>
        <a href="#/buscar" class="link-ver">${icone('olho')} Só quero ver as máquinas</a>
        <a href="#/" class="link-ver">${icone('voltar')} Voltar ao início</a>
      </header>

      <form id="form-entrar" class="bloco entrar-form">
        <h2>Entrar</h2>
        <label>E-mail<input type="email" name="email" required autocomplete="username" inputmode="email"></label>
        <label>Senha
          <span class="campo-senha"><input type="password" name="senha" required autocomplete="current-password">
          <button type="button" class="mostrar-senha" aria-label="Mostrar senha">${icone('olho')}</button></span>
        </label>
        <button class="btn btn-grande">Entrar</button>
        <p class="centro">Primeira vez? <a href="#/cadastro">Criar conta</a></p>
      </form>

      <section class="contas-teste">
        <h2>Contas de teste <small>toque para entrar</small></h2>
        ${CONTAS_TESTE.map((c, i) => `<button type="button" class="conta-teste ${c.papel === 'Administração' ? 'admin' : ''}" data-conta="${i}">
          <span class="avatar">${icone(c.icone)}</span>
          <span class="conta-texto"><strong>${c.papel}</strong><small>${c.email}</small><small>senha: <b>${c.senha}</b></small></span>
          ${icone('voltar', 'ic seta')}
        </button>`).join('')}
      </section>
    </div>`;

  const form = app.querySelector('#form-entrar');
  const entrar = async (email, senha) => {
    try {
      const { token } = await Api.chamar('POST', '/entrar', { email, senha });
      Api.guardarToken(token);
      await Dados.carregar();
      avisar(`${saudacao()}, ${primeiroNome(Dados.eu.nome)}!`);
      const destino = sessionStorage.getItem('cc_depois_entrar');
      sessionStorage.removeItem('cc_depois_entrar');
      irPara(Dados.admin ? '#/admin' : destino && !['#/entrar', '#/login', '#/', '#'].includes(destino) ? destino : '#/');
    } catch (e) {
      avisar(e.message, 'erro');
    }
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    entrar(form.email.value.trim(), form.senha.value);
  });
  app.querySelector('.mostrar-senha').addEventListener('click', () => {
    form.senha.type = form.senha.type === 'password' ? 'text' : 'password';
  });
  app.querySelectorAll('[data-conta]').forEach((b) =>
    b.addEventListener('click', () => {
      const c = CONTAS_TESTE[b.dataset.conta];
      form.email.value = c.email;
      form.senha.value = c.senha;
      entrar(c.email, c.senha);
    }),
  );
}

function telaCadastro(app) {
  app.innerHTML = `
    <form id="form-cadastro" class="bloco estreito">
      <h1>Criar conta</h1>
      <p class="muted">É rápido e não custa nada.</p>
      <label>Seu nome completo<input name="nome" required minlength="3" autocomplete="name"></label>
      <label>Telefone com DDD (WhatsApp)<input name="telefone" required inputmode="tel" placeholder="77 99999-0000" autocomplete="tel"></label>
      <label>E-mail<input type="email" name="email" required autocomplete="email"></label>
      <label>Crie uma senha <small>(pelo menos 6 letras ou números)</small><input type="password" name="senha" required minlength="6" autocomplete="new-password"></label>
      <label>Sua cidade<select name="municipio">${opcoes(Dados.d.municipios, '')}</select></label>
      <label>Nome da fazenda <small>(opcional)</small><input name="fazenda"></label>
      <label class="check"><input type="checkbox" name="aceite" required> Concordo com os termos de uso e com o cuidado dos meus dados</label>
      <button class="btn btn-grande">Criar conta</button>
      <p class="centro">Já tem conta? <a href="#/login">Entrar</a></p>
    </form>`;

  app.querySelector('#form-cadastro').addEventListener('submit', async (e) => {
    e.preventDefault();
    const dados = Object.fromEntries(new FormData(e.target));
    try {
      const { token } = await Api.chamar('POST', '/cadastro', dados);
      Api.guardarToken(token);
      await Dados.carregar();
      avisar('Conta criada! Bem-vindo à Conecta Campos.');
      irPara('#/');
    } catch (erro) {
      avisar(erro.message, 'erro');
    }
  });
}

function telaPerfil(app) {
  const u = Dados.eu;
  app.innerHTML = `
    <form id="form-perfil" class="bloco estreito">
      <div class="perfil-topo">
        <span class="avatar grande">${esc(u.nome.charAt(0))}</span>
        <div><h1>${esc(u.nome)}</h1>
        <p class="muted">${esc(u.email)} · ${u.papel === 'admin' ? 'Administração' : 'Usuário'}${u.verificado ? ` · ${icone('escudo')} verificado` : ''}</p></div>
      </div>
      <label>Nome<input name="nome" value="${esc(u.nome)}" required></label>
      <label>Nome da fazenda ou empresa<input name="fazenda" value="${esc(u.fazenda)}"></label>
      <label>Telefone<input name="telefone" value="${esc(u.telefone)}" required inputmode="tel"></label>
      <label>Cidade<select name="municipio">${opcoes(Dados.d.municipios, u.municipio)}</select></label>
      ${u.papel !== 'admin' ? `<label>Tempo para responder pedidos das suas máquinas<select name="prazoAceiteHoras">
        ${[6, 7, 8, 9, 10].map((h) => `<option value="${h}" ${h === u.prazoAceiteHoras ? 'selected' : ''}>${h} horas</option>`).join('')}
      </select></label>` : ''}
      <button class="btn">Salvar</button>
      <button type="button" id="sair" class="btn btn-sec">${icone('sair')} Sair da conta</button>
    </form>`;

  app.querySelector('#form-perfil').addEventListener('submit', async (e) => {
    e.preventDefault();
    await executar('PUT', '/perfil', Object.fromEntries(new FormData(e.target)), 'Dados salvos.');
    atualizarMenu();
  });
  app.querySelector('#sair').addEventListener('click', async () => {
    await Api.chamar('POST', '/sair').catch(() => {});
    Api.guardarToken(null);
    await Dados.carregar();
    location.hash = '#/login';
  });
}

// ---------- Minhas máquinas (o lado do dono) ----------

function telaMinhasMaquinas(app) {
  const eu = Dados.eu;
  const minhas = Dados.d.maquinas.filter((m) => m.donoId === eu.id);
  const pedidos = Dados.d.reservas.filter((r) => r.donoId === eu.id).sort((a, b) => b.criadaEm.localeCompare(a.criadaEm));
  const novos = pedidos.filter((r) => r.status === 'aguardando_aceite');
  const andamento = pedidos.filter((r) => ['confirmada', 'em_transporte', 'em_uso', 'devolvida'].includes(r.status));
  const antigos = pedidos.filter((r) => !novos.includes(r) && !andamento.includes(r));

  app.innerHTML = `
    <div class="titulo-acao">
      <div><h1>Minhas máquinas</h1><p class="muted">Pedidos que você recebeu e as máquinas que você anuncia.</p></div>
      <a class="btn" href="#/anunciar/nova">${icone('mais')} Anunciar máquina</a>
    </div>

    ${novos.length ? `<h2 class="subtitulo">${icone('alerta')} Pedidos novos (${novos.length})</h2><div class="lista">${novos.map((r) => cartaoReserva(r, true)).join('')}</div>` : ''}
    ${andamento.length ? `<h2 class="subtitulo">Alugadas agora</h2><div class="lista">${andamento.map((r) => cartaoReserva(r, true)).join('')}</div>` : ''}

    <h2 class="subtitulo">Suas máquinas (${minhas.length})</h2>
    ${minhas.length ? `<div class="grade">${minhas.map((m) => `
      <div class="cartao">
        <div class="cartao-foto">${fotoMaquina(m)}<span class="status status-${m.status === 'publicada' ? 'confirmada' : 'cancelada'} sobre-foto">${m.status === 'publicada' ? 'Aparecendo na busca' : 'Pausada'}</span></div>
        <div class="cartao-corpo">
          <h3>${esc(m.marca)} ${esc(m.modelo)} <small>${m.ano}</small></h3>
          <p class="muted">${esc(m.municipio)} · ${brlCurto(m.diariaCentavos)} por dia</p>
          <div class="botoes">
            <a class="btn btn-sec" href="#/anunciar/${m.id}">Editar</a>
            <button class="btn btn-sec" data-alternar="${m.id}">${m.status === 'publicada' ? 'Pausar' : 'Mostrar de novo'}</button>
            <button class="btn btn-link-perigo" data-excluir="${m.id}">Apagar</button>
          </div>
        </div>
      </div>`).join('')}</div>`
      : `<div class="vazio"><p>Você ainda não anunciou nenhuma máquina.</p><a class="btn" href="#/anunciar/nova">Anunciar minha primeira máquina</a></div>`}

    ${antigos.length ? `<details class="mais-opcoes"><summary>Pedidos antigos (${antigos.length})</summary><div class="lista">${antigos.map((r) => cartaoReserva(r, true)).join('')}</div></details>` : ''}`;

  app.querySelectorAll('[data-alternar]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (await executar('POST', `/maquinas/${b.dataset.alternar}/alternar`, {}, 'Pronto!')) telaMinhasMaquinas(app);
    }),
  );
  app.querySelectorAll('[data-excluir]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!confirm('Apagar este anúncio? Isso não tem volta.')) return;
      if (await executar('DELETE', `/maquinas/${b.dataset.excluir}`, null, 'Anúncio apagado.')) telaMinhasMaquinas(app);
    }),
  );
}

function telaFormMaquina(app, id) {
  const d = Dados.d;
  const eu = Dados.eu;
  const m = id ? Dados.maquina(id) : null;
  if (id && (!m || m.donoId !== eu.id)) return telaNaoEncontrada(app);
  const reais = (c) => (c == null ? '' : c / 100);
  const marcado = (lista, slug) => (lista?.includes(slug) ? 'checked' : '');

  app.innerHTML = `
    <a href="#/minhas-maquinas" class="voltar">${icone('voltar')} Voltar</a>
    <form id="form-maquina" class="bloco estreito">
      <h1>${m ? 'Editar máquina' : 'Anunciar máquina'}</h1>

      <fieldset class="passo"><legend><span class="num">1</span> Que máquina é?</legend>
        <div class="tipos-maquina">
          ${d.categorias.map((c) => `<label class="tipo"><input type="radio" name="categoria" value="${c.slug}" ${(m?.categoria || 'trator') === c.slug ? 'checked' : ''}>${fotoCategoria(c.slug)}<span>${esc(c.nome)}</span></label>`).join('')}
        </div>
        <div class="linha">
          <label>Marca<input name="marca" value="${esc(m?.marca)}" required placeholder="Ex.: John Deere"></label>
          <label>Modelo<input name="modelo" value="${esc(m?.modelo)}" required placeholder="Ex.: 8R 370"></label>
        </div>
        <div class="linha">
          <label>Ano<input type="number" name="ano" min="1970" max="2030" value="${m?.ano ?? ''}" required inputmode="numeric"></label>
          <label>Potência (cv)<input type="number" name="potenciaCv" min="0" value="${m?.potenciaCv ?? ''}" inputmode="numeric"></label>
          <label>Horas de uso<input type="number" name="horimetro" min="0" value="${m?.horimetro ?? 0}" inputmode="numeric"></label>
          <label>Última revisão<input type="date" name="revisadaEm" max="${hojeISO()}" value="${m?.revisadaEm ?? ''}"></label>
        </div>
        <label class="check"><input type="checkbox" name="gps" ${m?.gps ? 'checked' : ''}> Tem GPS</label>
        <label class="check"><input type="checkbox" name="pilotoAutomatico" ${m?.pilotoAutomatico ? 'checked' : ''}> Tem piloto automático</label>
        <label>Conte um pouco sobre ela<textarea name="descricao" rows="3" placeholder="Ex.: revisada, pneus novos, pronta para a safra.">${esc(m?.descricao)}</textarea></label>
      </fieldset>

      <fieldset class="passo"><legend><span class="num">2</span> Onde ela fica?</legend>
        <label>Cidade<select name="municipio">${opcoes(d.municipios, m?.municipio || eu.municipio)}</select></label>
      </fieldset>

      <fieldset class="passo"><legend><span class="num">3</span> Quanto custa?</legend>
        <div class="linha">
          <label>Preço por dia (R$)<input type="number" name="diaria" min="1" step="0.01" value="${reais(m?.diariaCentavos)}" required inputmode="decimal"></label>
          <label>Mínimo de dias<input type="number" name="minDias" min="1" max="30" value="${m?.minDias ?? 1}" required inputmode="numeric"></label>
        </div>
        <label>Operador por dia (R$) <small>deixe vazio se não oferece</small><input type="number" name="operador" min="0" step="0.01" value="${reais(m?.operadorCentavos)}" inputmode="decimal"></label>
        <label>Entrega por km (R$) <small>deixe vazio se o cliente busca</small><input type="number" name="frete" min="0" step="0.01" value="${reais(m?.fretePorKmCentavos)}" inputmode="decimal"></label>
      </fieldset>

      <fieldset class="passo"><legend><span class="num">4</span> Serve para quais lavouras e solos?</legend>
        <div class="marcas">${d.culturas.map((c) => `<label class="check"><input type="checkbox" name="culturas" value="${c.slug}" ${marcado(m?.culturas, c.slug)}> ${esc(c.nome)}</label>`).join('')}</div>
        <div class="marcas">${d.solos.map((s) => `<label class="check"><input type="checkbox" name="solos" value="${s.slug}" ${marcado(m?.solos, s.slug)}> ${esc(s.nome)}</label>`).join('')}</div>
      </fieldset>

      <button class="btn btn-grande">${m ? 'Salvar mudanças' : 'Publicar anúncio'}</button>
    </form>`;

  app.querySelector('#form-maquina').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const dados = Object.fromEntries(f);
    Object.assign(dados, { gps: f.has('gps'), pilotoAutomatico: f.has('pilotoAutomatico'), culturas: f.getAll('culturas'), solos: f.getAll('solos') });
    const ok = m
      ? await executar('PUT', `/maquinas/${m.id}`, dados, 'Mudanças salvas.')
      : await executar('POST', '/maquinas', dados, 'Anúncio publicado! Sua máquina já aparece na busca.');
    if (ok) location.hash = '#/minhas-maquinas';
  });
}

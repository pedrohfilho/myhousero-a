// Telas de máquinas: início (busca), página da máquina (preço) e confirmação do pedido.

const FILTRO_PADRAO = { texto: '', municipio: '', gps: null, categoria: '', cultura: '', solo: '', raio: 50, inicio: '', fim: '', operador: false, ordem: 'distancia' };
const RAIOS = [30, 50, 100];
const filtros = { ...FILTRO_PADRAO, ...JSON.parse(sessionStorage.getItem('cc_filtros') || '{}') };
if (!RAIOS.includes(filtros.raio)) filtros.raio = 50;
const guardarFiltros = () => sessionStorage.setItem('cc_filtros', JSON.stringify(filtros));

// "Colheitadeira" encontra "colheitadeiras"; "algodao" encontra "algodão".
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// Ponto de partida das distâncias: GPS do aparelho ou centro da cidade escolhida.
function origemBusca() {
  if (filtros.gps) return { ...filtros.gps, nome: 'você' };
  const cidade = Dados.municipio(filtros.municipio) || Dados.municipio(Dados.eu?.municipio) || Dados.d.municipios[0];
  return { lat: cidade.lat, lng: cidade.lng, nome: cidade.nome };
}

function telaInicio(app) {
  const d = Dados.d;
  const eu = Dados.eu;
  if (!filtros.municipio) filtros.municipio = eu?.municipio || d.municipios[0].nome;
  const maisAberto = filtros.cultura || filtros.solo || filtros.inicio || filtros.operador || filtros.ordem !== 'distancia';
  const pedidos = Dados.pedidosNovos();

  app.innerHTML = `
    <section class="boas-vindas">
      <h1>${eu ? `${saudacao()}, ${esc(primeiroNome(eu.nome))}!` : 'Encontre a máquina certa para a sua lavoura'}</h1>
      <p>Escolha a máquina, veja o preço na hora e peça o aluguel. O dono responde em poucas horas.</p>
    </section>
    ${pedidos ? `<a class="faixa-aviso" href="#/minhas-maquinas">${icone('alerta')} <span>Você tem <strong>${pedidos} pedido${pedidos > 1 ? 's' : ''} novo${pedidos > 1 ? 's' : ''}</strong> esperando resposta.</span> <b>Ver</b></a>` : ''}

    <form id="form-texto" class="campo-busca" role="search">
      ${icone('busca')}
      <input type="search" name="texto" value="${esc(filtros.texto)}" placeholder="Buscar: trator, colheitadeira, John Deere…" aria-label="Buscar máquina">
    </form>

    <div class="pergunta-linha">
      <h2 class="pergunta"><span class="num">1</span> Qual máquina você precisa?</h2>
      <a href="#/guia" class="link-guia">${icone('lista')} Saiba mais das máquinas</a>
    </div>
    <div class="categorias">
      <button class="categoria ${!filtros.categoria ? 'ativa' : ''}" data-categoria=""><span class="categoria-todas">${icone('lista')}</span><span>Todas</span></button>
      ${d.categorias.map((c) => `<button class="categoria ${filtros.categoria === c.slug ? 'ativa' : ''}" data-categoria="${c.slug}">${fotoCategoria(c.slug)}<span>${esc(c.nome)}</span></button>`).join('')}
    </div>

    <h2 class="pergunta"><span class="num">2</span> Perto de onde?</h2>
    <div class="onde">
      <div class="onde-cidade">
        <select id="municipio" aria-label="Cidade">
          ${filtros.gps ? '<option value="__gps" selected>Minha localização (GPS)</option>' : ''}
          ${opcoes(d.municipios, filtros.gps ? '' : filtros.municipio)}
        </select>
        <button type="button" id="gps" class="btn btn-sec btn-gps">${icone('mira')} Usar minha localização</button>
      </div>
      <div class="distancias" role="group" aria-label="Distância">
        ${RAIOS.map((km) => `<button data-raio="${km}" class="${filtros.raio === km ? 'ativa' : ''}">até ${km} km</button>`).join('')}
      </div>
    </div>

    <details class="mais-opcoes" ${maisAberto ? 'open' : ''}>
      <summary>Mais opções (datas, lavoura, solo)</summary>
      <form id="mais" class="grade-form">
        <label>Pegar no dia<input type="date" name="inicio" min="${hojeISO()}" value="${filtros.inicio}"></label>
        <label>Devolver no dia<input type="date" name="fim" min="${hojeISO(1)}" value="${filtros.fim}"></label>
        <label>Lavoura<select name="cultura">${opcoes(d.culturas, filtros.cultura, 'Qualquer')}</select></label>
        <label>Tipo de solo<select name="solo">${opcoes(d.solos, filtros.solo, 'Qualquer')}</select></label>
        <label>Mostrar primeiro<select name="ordem">
          <option value="distancia">As mais perto</option><option value="preco">As mais baratas</option><option value="nota">As mais bem avaliadas</option>
        </select></label>
        <label class="check"><input type="checkbox" name="operador" ${filtros.operador ? 'checked' : ''}> Só com operador (motorista)</label>
      </form>
    </details>

    <div id="filtros-ativos" class="filtros-ativos"></div>
    <h2 class="pergunta" id="titulo-resultados"></h2>
    <div id="resultados" class="grade"></div>`;

  const atualizar = () => {
    guardarFiltros();
    mostrarResultados(app);
  };
  app.querySelector('#form-texto').addEventListener('submit', (e) => e.preventDefault());
  app.querySelector('[name="texto"]').addEventListener('input', (e) => {
    filtros.texto = e.target.value;
    atualizar();
  });
  app.querySelectorAll('[data-categoria]').forEach((b) =>
    b.addEventListener('click', () => {
      filtros.categoria = b.dataset.categoria;
      app.querySelectorAll('[data-categoria]').forEach((x) => x.classList.toggle('ativa', x === b));
      atualizar();
    }),
  );
  app.querySelectorAll('[data-raio]').forEach((b) =>
    b.addEventListener('click', () => {
      filtros.raio = Number(b.dataset.raio);
      app.querySelectorAll('[data-raio]').forEach((x) => x.classList.toggle('ativa', x === b));
      atualizar();
    }),
  );
  app.querySelector('#municipio').addEventListener('change', (e) => {
    if (e.target.value === '__gps') return;
    filtros.municipio = e.target.value;
    filtros.gps = null;
    guardarFiltros();
    telaInicio(app);
  });
  app.querySelector('#gps').addEventListener('click', (e) => usarGps(app, e.currentTarget));
  const form = app.querySelector('#mais');
  form.ordem.value = filtros.ordem;
  form.addEventListener('input', () => {
    Object.assign(filtros, {
      inicio: form.inicio.value,
      fim: form.fim.value,
      cultura: form.cultura.value,
      solo: form.solo.value,
      ordem: form.ordem.value,
      operador: form.operador.checked,
    });
    atualizar();
  });
  mostrarResultados(app);
}

function usarGps(app, botao) {
  if (!navigator.geolocation) return avisar('Este aparelho não tem localização. Escolha a cidade.', 'erro');
  botao.disabled = true;
  botao.lastChild.textContent = ' Procurando…';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      filtros.gps = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      guardarFiltros();
      avisar('Pronto! Mostrando as máquinas perto de você.');
      telaInicio(app);
    },
    () => {
      botao.disabled = false;
      botao.lastChild.textContent = ' Usar minha localização';
      avisar('Não conseguimos sua localização. Libere o GPS ou escolha a cidade.', 'erro');
    },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 },
  );
}

function buscarMaquinas() {
  const origem = origemBusca();
  const comDatas = filtros.inicio && filtros.fim && filtros.inicio < filtros.fim;
  const termos = semAcento(filtros.texto).split(/\s+/).filter(Boolean);
  const ordem = {
    distancia: (a, b) => a.km - b.km,
    preco: (a, b) => a.diariaCentavos - b.diariaCentavos,
    nota: (a, b) => (b.nota ?? 0) - (a.nota ?? 0) || a.km - b.km,
  };
  return Dados.d.maquinas
    .filter((m) => m.status === 'publicada' && m.donoId !== Dados.eu?.id)
    .map((m) => ({ ...m, km: distanciaKm(origem.lat, origem.lng, m.lat, m.lng), nota: Dados.nota(m.id) }))
    .filter((m) => m.km <= filtros.raio)
    .filter((m) => !filtros.categoria || m.categoria === filtros.categoria)
    .filter((m) => {
      if (!termos.length) return true;
      const onde = semAcento(`${Dados.nomeCategoria(m.categoria)} ${m.marca} ${m.modelo} ${m.municipio} ${m.culturas.map(Dados.nomeCultura.bind(Dados)).join(' ')}`);
      return termos.every((t) => onde.includes(t.replace(/s$/, '')));
    })
    .filter((m) => !filtros.cultura || m.culturas.includes(filtros.cultura))
    .filter((m) => !filtros.solo || m.solos.includes(filtros.solo))
    .filter((m) => !filtros.operador || m.operadorCentavos != null)
    .filter((m) => !comDatas || Dados.livre(m.id, filtros.inicio, filtros.fim))
    .sort(ordem[filtros.ordem] || ordem.distancia);
}

// Filtros escolhidos, cada um com um × para tirar.
function mostrarFiltrosAtivos(app) {
  const ativos = [];
  if (filtros.texto) ativos.push(['texto', `"${filtros.texto}"`]);
  if (filtros.categoria) ativos.push(['categoria', Dados.nomeCategoria(filtros.categoria)]);
  if (filtros.cultura) ativos.push(['cultura', Dados.nomeCultura(filtros.cultura)]);
  if (filtros.solo) ativos.push(['solo', Dados.nomeSolo(filtros.solo)]);
  if (filtros.inicio && filtros.fim) ativos.push(['datas', `${dataCurta(filtros.inicio)} a ${dataCurta(filtros.fim)}`]);
  if (filtros.operador) ativos.push(['operador', 'Com operador']);
  if (filtros.gps) ativos.push(['gps', 'Perto de você (GPS)']);
  const caixa = app.querySelector('#filtros-ativos');
  caixa.innerHTML = ativos.length
    ? ativos.map(([chave, rotulo]) => `<button class="chip" data-tirar="${chave}" aria-label="Tirar filtro ${esc(rotulo)}">${esc(rotulo)} ${icone('fechar')}</button>`).join('') + (ativos.length > 1 ? '<button class="chip chip-limpar" data-tirar="tudo">Limpar tudo</button>' : '')
    : '';
  caixa.querySelectorAll('[data-tirar]').forEach((b) =>
    b.addEventListener('click', () => {
      const chave = b.dataset.tirar;
      if (chave === 'tudo') Object.assign(filtros, { ...FILTRO_PADRAO, municipio: filtros.municipio, raio: filtros.raio });
      else if (chave === 'datas') Object.assign(filtros, { inicio: '', fim: '' });
      else filtros[chave] = FILTRO_PADRAO[chave];
      guardarFiltros();
      telaInicio(app);
    }),
  );
}

function mostrarResultados(app) {
  mostrarFiltrosAtivos(app);
  const lista = buscarMaquinas();
  const origem = origemBusca();
  app.querySelector('#titulo-resultados').innerHTML = lista.length
    ? `${lista.length} ${lista.length > 1 ? 'máquinas encontradas' : 'máquina encontrada'} <small>até ${filtros.raio} km de ${esc(origem.nome)}</small>`
    : 'Nenhuma máquina encontrada';
  const caixa = app.querySelector('#resultados');
  if (lista.length) {
    caixa.innerHTML = lista.map((m) => cartaoMaquina(m)).join('');
    return;
  }
  caixa.innerHTML = `<div class="vazio">
    <p>Não achamos máquinas com essas escolhas${filtros.raio < 100 ? ` até ${filtros.raio} km` : ''}.</p>
    ${filtros.raio < 100 ? '<button class="btn" id="ampliar">Procurar até 100 km</button>' : ''}
    <button class="btn btn-sec" id="ver-todas">Tirar os filtros</button>
  </div>`;
  caixa.querySelector('#ampliar')?.addEventListener('click', () => {
    filtros.raio = 100;
    guardarFiltros();
    telaInicio(app);
  });
  caixa.querySelector('#ver-todas').addEventListener('click', () => {
    Object.assign(filtros, { ...FILTRO_PADRAO, municipio: filtros.municipio, gps: filtros.gps, raio: 100 });
    guardarFiltros();
    telaInicio(app);
  });
}

const km = (valor) => `${String(valor).replace('.', ',')} km`;

function cartaoMaquina(m) {
  const dono = Dados.usuario(m.donoId);
  const qtdAvaliacoes = Dados.avaliacoes(m.id).length;
  const selos = [m.operadorCentavos ? 'Com operador' : '', m.fretePorKmCentavos ? 'Entrega na fazenda' : ''].filter(Boolean);
  return `<a class="cartao" href="#/maquina/${m.id}">
    <div class="cartao-foto">${fotoMaquina(m)}<span class="etiqueta sobre-foto">${esc(Dados.nomeCategoria(m.categoria))}</span></div>
    <div class="cartao-corpo">
      <h3>${esc(m.marca)} ${esc(m.modelo)} <small>${m.ano}</small></h3>
      <p class="local">${icone('local')} ${esc(m.municipio)}${m.km != null ? ` · <strong>${km(m.km)}</strong>` : ''}</p>
      <p class="para">${icone('folha')} ${m.culturas.map((c) => esc(Dados.nomeCultura(c))).join(', ')}</p>
      ${selos.length ? `<p class="selos">${selos.map((s) => `<span>${s}</span>`).join('')}</p>` : ''}
      <div class="cartao-rodape">
        <p class="preco"><strong>${brlCurto(m.diariaCentavos)}</strong> por dia</p>
        ${m.nota ? `<span class="nota">${icone('estrela')} ${String(m.nota).replace('.', ',')} <small>(${qtdAvaliacoes})</small></span>` : ''}
      </div>
      ${dono?.verificado ? `<p class="verificado">${icone('escudo')} Dono verificado</p>` : ''}
      <span class="btn btn-sec cartao-botao">Ver preço e alugar</span>
    </div>
  </a>`;
}

function mesAno(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' }).replace('.', '');
}

function telaMaquina(app, id) {
  const m = Dados.maquina(id);
  if (!m) return telaNaoEncontrada(app);
  const d = Dados.d;
  const eu = Dados.eu;
  const dono = Dados.usuario(m.donoId);
  const avaliacoes = Dados.avaliacoes(m.id);
  const nota = Dados.nota(m.id);
  const ocupadas = Dados.ocupacoes(m.id).filter((o) => o.fim >= hojeISO());
  const ehDono = eu?.id === m.donoId;
  const origem = origemBusca();
  const distancia = distanciaKm(origem.lat, origem.lng, m.lat, m.lng);
  let passo = 0;
  const numero = () => `<span class="num">${++passo}</span>`;

  app.innerHTML = `
    <div class="barra-voltar">
      <a href="#/" class="voltar">${icone('voltar')} Voltar</a>
      <button type="button" id="compartilhar" class="btn btn-sec pequeno">${icone('compartilhar')} Compartilhar</button>
    </div>
    <div class="pagina-maquina">
      <section>
        <div class="foto-grande">${fotoMaquina(m)}</div>
        <p class="legenda-foto">Foto ilustrativa do tipo de máquina.</p>
        <span class="etiqueta">${esc(Dados.nomeCategoria(m.categoria))}</span>
        <h1>${esc(m.marca)} ${esc(m.modelo)} <small>${m.ano}</small></h1>
        <p class="local">${icone('local')} ${esc(m.municipio)} · <strong>${km(distancia)}</strong> de ${esc(origem.nome)}</p>
        <p class="local">${nota ? `${icone('estrela')} ${String(nota).replace('.', ',')} (${avaliacoes.length} ${avaliacoes.length > 1 ? 'avaliações' : 'avaliação'}) · ` : ''}${m.revisadaEm ? `${icone('ferramenta')} Revisada em ${mesAno(m.revisadaEm)}` : ''}</p>

        <div class="destaques">
          <div>${icone('dinheiro')}<strong>${brlCurto(m.diariaCentavos)}</strong><span>por dia</span></div>
          <div>${icone('pessoa')}<strong>${m.operadorCentavos ? 'Sim' : 'Não'}</strong><span>${m.operadorCentavos ? `operador: ${brlCurto(m.operadorCentavos)}/dia` : 'tem operador'}</span></div>
          <div>${icone('caminhao')}<strong>${m.fretePorKmCentavos ? 'Sim' : 'Não'}</strong><span>${m.fretePorKmCentavos ? 'entrega na fazenda' : 'só retirada'}</span></div>
          <div>${icone('calendario')}<strong>${m.minDias}</strong><span>${m.minDias > 1 ? 'dias no mínimo' : 'dia no mínimo'}</span></div>
        </div>

        <div class="bloco">
          <h2>Serve para a sua lavoura?</h2>
          <dl class="ficha">
            <dt>Lavouras</dt><dd>${m.culturas.map((c) => esc(Dados.nomeCultura(c))).join(', ')}</dd>
            <dt>Solos</dt><dd>${m.solos.map((s) => esc(Dados.nomeSolo(s))).join(', ')}</dd>
            ${m.potenciaCv ? `<dt>Potência</dt><dd>${m.potenciaCv} cv</dd>` : ''}
            <dt>GPS</dt><dd>${m.gps ? 'Tem' : 'Não tem'}</dd>
            <dt>Piloto automático</dt><dd>${m.pilotoAutomatico ? 'Tem' : 'Não tem'}</dd>
            <dt>Horas de uso</dt><dd>${m.horimetro.toLocaleString('pt-BR')} h</dd>
          </dl>
          <p class="descricao">${esc(m.descricao)}</p>
        </div>

        <div class="bloco dono">
          <span class="avatar">${esc((dono?.fazenda || dono?.nome || '?').charAt(0))}</span>
          <div><strong>${esc(dono?.fazenda || dono?.nome)}</strong>
            <p class="muted">${dono?.verificado ? `${icone('escudo')} Dono verificado pela Conecta Campos` : 'Dono ainda não verificado'}</p></div>
        </div>

        <div class="bloco">
          <h2>Dias já alugados</h2>
          ${ocupadas.length ? `<ul class="ocupadas">${ocupadas.map((o) => `<li>${dataCurta(o.inicio)} até ${dataCurta(o.fim)}</li>`).join('')}</ul>` : '<p class="muted">Nenhum. A máquina está livre.</p>'}
        </div>

        <div class="bloco">
          <h2>O que dizem</h2>
          ${avaliacoes.length ? avaliacoes.map((a) => `<p class="avaliacao"><span class="estrelas">${'★'.repeat(a.nota)}${'☆'.repeat(5 - a.nota)}</span> ${esc(a.comentario)} <span class="muted">— ${esc(a.autor)}</span></p>`).join('') : '<p class="muted">Ainda sem avaliações.</p>'}
        </div>
      </section>

      <form id="form-reserva" class="calculadora" novalidate>
        <h2>Quanto vai custar?</h2>
        <fieldset class="passo"><legend>${numero()} Quais dias?</legend>
          <div class="linha">
            <label>Pegar no dia<input type="date" name="inicio" min="${hojeISO()}" value="${filtros.inicio}"></label>
            <label>Devolver no dia<input type="date" name="fim" min="${hojeISO(1)}" value="${filtros.fim}"></label>
          </div>
        </fieldset>
        ${m.operadorCentavos ? `<fieldset class="passo"><legend>${numero()} Precisa de operador?</legend>
          <div class="escolhas">
            <label class="escolha"><input type="radio" name="comOperador" value="" checked><span>Não, eu mesmo opero</span></label>
            <label class="escolha"><input type="radio" name="comOperador" value="1"><span>Sim <small>+ ${brlCurto(m.operadorCentavos)} por dia</small></span></label>
          </div></fieldset>` : ''}
        ${m.fretePorKmCentavos ? `<fieldset class="passo"><legend>${numero()} Como a máquina chega?</legend>
          <div class="escolhas">
            <label class="escolha"><input type="radio" name="entrega" value="" checked><span>Eu busco</span></label>
            <label class="escolha"><input type="radio" name="entrega" value="1"><span>Entregar na fazenda <small>${brl(m.fretePorKmCentavos)} por km</small></span></label>
          </div>
          <label id="campo-local" hidden>Cidade da fazenda<select name="local">${opcoes(d.municipios, eu?.municipio || filtros.municipio)}</select></label>
        </fieldset>` : ''}
        <fieldset class="passo"><legend>${numero()} Como vai pagar?</legend>
          <div class="escolhas tres">
            <label class="escolha"><input type="radio" name="pagamento" value="pix" checked><span>Pix <small>${d.config.descontoPixBps / 100}% de desconto</small></span></label>
            <label class="escolha"><input type="radio" name="pagamento" value="cartao"><span>Cartão</span></label>
            <label class="escolha"><input type="radio" name="pagamento" value="boleto"><span>Boleto</span></label>
          </div>
        </fieldset>
        <div id="valores"></div>
        <button class="btn btn-grande" ${ehDono || Dados.admin ? 'disabled' : ''}>${ehDono ? 'Esta máquina é sua' : Dados.admin ? 'Administração não faz aluguel' : 'Continuar'}</button>
        <p class="muted pequeno centro">Na próxima tela você confere tudo antes de enviar.</p>
      </form>
    </div>`;

  app.querySelector('#compartilhar').addEventListener('click', () => compartilhar(m));

  const form = app.querySelector('#form-reserva');
  const valorRadio = (nome) => form.querySelector(`[name="${nome}"]:checked`)?.value || '';
  const lerPedido = () => {
    const entrega = !!valorRadio('entrega');
    const local = entrega ? Dados.municipio(form.local.value) : null;
    return {
      maquinaId: m.id,
      inicio: form.inicio.value,
      fim: form.fim.value,
      comOperador: !!valorRadio('comOperador'),
      entrega,
      local: local?.nome ?? null,
      distanciaKm: local ? distanciaKm(local.lat, local.lng, m.lat, m.lng) : 0,
      pagamento: valorRadio('pagamento') || 'pix',
    };
  };
  const calcular = () => {
    const pedido = lerPedido();
    if (!pedido.inicio || !pedido.fim) return { aviso: 'Escolha os dias para ver o preço.' };
    const q = orcamento(m, pedido, d.config);
    if (q.erro) return { erro: q.erro };
    if (!Dados.livre(m.id, pedido.inicio, pedido.fim)) return { erro: 'A máquina já está alugada nesses dias. Escolha outros dias.' };
    return { pedido, q };
  };
  const atualizar = () => {
    if (form.local) app.querySelector('#campo-local').hidden = !valorRadio('entrega');
    const r = calcular();
    const caixa = app.querySelector('#valores');
    if (r.aviso) caixa.innerHTML = `<p class="dica">${icone('calendario')} ${r.aviso}</p>`;
    else if (r.erro) caixa.innerHTML = `<p class="alerta">${esc(r.erro)}</p>`;
    else caixa.innerHTML = resumoValores(r.q, 'Total a pagar');
  };
  form.addEventListener('input', atualizar);
  atualizar();

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!eu) {
      avisar('Entre na sua conta para pedir o aluguel.', 'erro');
      sessionStorage.setItem('cc_depois_entrar', location.hash);
      irPara('#/entrar');
      return;
    }
    const r = calcular();
    if (!r.q) return avisar(r.aviso || r.erro, 'erro');
    telaConfirmar(app, m, r.pedido, r.q);
  });
}

// Último passo: o produtor confere tudo e envia o pedido.
function telaConfirmar(app, m, pedido, q) {
  const pagamento = { pix: 'Pix', cartao: 'Cartão de crédito', boleto: 'Boleto' }[pedido.pagamento];
  window.scrollTo(0, 0);
  app.innerHTML = `
    <button type="button" class="voltar" id="editar">${icone('voltar')} Voltar e mudar</button>
    <form id="form-confirmar" class="estreito">
      <h1>Confira o seu pedido</h1>
      <div class="bloco resumo-pedido">
        <div class="miniatura">${fotoMaquina(m)}</div>
        <dl class="ficha">
          <dt>Máquina</dt><dd>${esc(m.marca)} ${esc(m.modelo)} <small>(${esc(Dados.nomeCategoria(m.categoria).toLowerCase())})</small></dd>
          <dt>Dias</dt><dd>${dataCurta(pedido.inicio)} até ${dataCurta(pedido.fim)} (${q.dias} ${q.dias > 1 ? 'dias' : 'dia'})</dd>
          <dt>Operador</dt><dd>${pedido.comOperador ? 'Sim' : 'Não, eu opero'}</dd>
          <dt>Entrega</dt><dd>${pedido.entrega ? `Na fazenda, em ${esc(pedido.local)}` : `Eu busco em ${esc(m.municipio)}`}</dd>
          <dt>Pagamento</dt><dd>${pagamento}</dd>
        </dl>
      </div>
      ${pedido.entrega ? `<label>Nome da fazenda ou ponto de referência <small>(para o dono achar)</small><input name="enderecoEntrega" maxlength="120" placeholder="Ex.: Fazenda Boa Vista, entrada pelo km 12"></label>` : ''}
      <div class="bloco">${resumoValores(q, 'Total a pagar')}</div>
      <div class="bloco">
        <h2>Regras do aluguel</h2>
        <ul class="regras-lista">
          <li>O dinheiro fica guardado com a Conecta Campos e só vai para o dono depois da entrega.</li>
          <li>Se o dono recusar, você recebe tudo de volta.</li>
          <li>Cancelar com 2 dias ou mais de antecedência: devolvemos tudo.</li>
          <li>Entre 1 e 2 dias antes: fica 20% do aluguel e a taxa.</li>
          <li>Menos de 1 dia antes: fica metade de 1 dia de aluguel e a taxa.</li>
        </ul>
        <label class="check"><input type="checkbox" name="vistoria"> Vou conferir a máquina na entrega e na devolução junto com o dono</label>
        <label class="check"><input type="checkbox" name="caucao"> Concordo que a caução de ${brl(q.caucao)} fica guardada até a devolução</label>
      </div>
      <button class="btn btn-grande">${icone('check')} Confirmar e enviar pedido</button>
      <p class="muted pequeno centro">Pagamento de teste (projeto acadêmico). Nada é cobrado de verdade.</p>
    </form>`;

  app.querySelector('#editar').addEventListener('click', () => telaMaquina(app, m.id));
  const form = app.querySelector('#form-confirmar');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!form.vistoria.checked || !form.caucao.checked) return avisar('Marque as duas caixinhas das regras para continuar.', 'erro');
    const botao = form.querySelector('button.btn-grande');
    botao.disabled = true;
    botao.textContent = 'Enviando…';
    const corpo = { ...pedido, enderecoEntrega: form.enderecoEntrega?.value || '' };
    const resposta = await executar('POST', '/reservas', corpo, 'Pedido enviado! Agora é só esperar o dono responder.');
    if (resposta) irPara(`#/reserva/${resposta.id}`);
    else {
      botao.disabled = false;
      botao.innerHTML = `${icone('check')} Confirmar e enviar pedido`;
    }
  });
}

async function compartilhar(m) {
  const link = `${location.origin}${location.pathname}#/maquina/${m.id}`;
  const texto = `${Dados.nomeCategoria(m.categoria)} ${m.marca} ${m.modelo} por ${brlCurto(m.diariaCentavos)} por dia na Conecta Campos`;
  if (navigator.share) {
    try {
      await navigator.share({ title: 'Conecta Campos', text: texto, url: link });
    } catch {
      /* a pessoa fechou */
    }
    return;
  }
  try {
    await navigator.clipboard.writeText(`${texto}: ${link}`);
    avisar('Link copiado! É só colar no WhatsApp.');
  } catch {
    prompt('Copie o link:', link);
  }
}

// Total grande e a conta explicada linha a linha.
function resumoValores(q, titulo) {
  return `<div class="resumo">
    <p class="resumo-titulo">${titulo}</p>
    <p class="resumo-total">${brl(q.total)}</p>
    <p class="dica">Desse valor, <strong>${brl(q.caucao)}</strong> é caução: volta para você quando a máquina for devolvida sem problema.</p>
    <table class="valores">
      ${q.linhas.map(([rotulo, valor]) => `<tr class="${valor < 0 ? 'desconto' : ''}"><td>${esc(rotulo)}</td><td>${brl(valor)}</td></tr>`).join('')}
      <tr class="total"><td>Total</td><td>${brl(q.total)}</td></tr>
    </table>
  </div>`;
}

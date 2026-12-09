// Início do app: carrega os dados, monta o menu de cada perfil e troca de tela conforme o endereço (#/...).

// [endereço, tela, quem pode ver: 'todos' | 'usuario' | 'admin' | 'logado']
const ROTAS = [
  [/^#\/?$/, telaRaiz, 'todos'],
  [/^#\/buscar$/, telaInicio, 'todos'],
  [/^#\/maquina\/([\w-]+)$/, telaMaquina, 'todos'],
  [/^#\/login$/, telaEntrar, 'todos'],
  [/^#\/entrar$/, () => irPara('#/login'), 'todos'], // endereço antigo: continua funcionando
  [/^#\/cadastro$/, telaCadastro, 'todos'],
  [/^#\/creditos$/, telaCreditos, 'todos'],
  [/^#\/guia(?:\/([\w-]+))?$/, telaGuia, 'todos'],
  [/^#\/alugueis$/, telaAlugueis, 'usuario'],
  [/^#\/minhas-maquinas$/, telaMinhasMaquinas, 'usuario'],
  [/^#\/anunciar\/nova$/, (app) => telaFormMaquina(app, null), 'usuario'],
  [/^#\/anunciar\/([\w-]+)$/, telaFormMaquina, 'usuario'],
  [/^#\/reserva\/([\w-]+)$/, telaReserva, 'logado'],
  [/^#\/perfil$/, telaPerfil, 'logado'],
  [/^#\/admin$/, telaAdmin, 'admin'],
  [/^#\/admin\/usuarios$/, telaAdminUsuarios, 'admin'],
  [/^#\/admin\/maquinas$/, telaAdminMaquinas, 'admin'],
  [/^#\/admin\/reservas$/, telaAdminReservas, 'admin'],
];

// Sem login: boas-vindas. Usuário: busca. Admin: painel.
function telaRaiz(app) {
  if (!Dados.eu) return telaBoasVindas(app);
  if (Dados.admin) return irPara('#/admin');
  telaInicio(app);
}

function telaCreditos(app) {
  app.innerHTML = `<div class="bloco estreito">
    <h1>Créditos das fotos</h1>
    <p class="muted">As fotos são exemplos de cada tipo de máquina, do Wikimedia Commons (uso livre). Não são as máquinas anunciadas.</p>
    <ul class="creditos">${CREDITOS_FOTOS.map(([tipo, autor, licenca, link]) => `<li><strong>${tipo}</strong>: foto de ${esc(autor)}, licença ${licenca}. <a href="${link}" target="_blank" rel="noopener">Ver original</a></li>`).join('')}</ul>
    <a class="btn btn-sec" href="#/">Voltar</a>
  </div>`;
}

function telaNaoEncontrada(app) {
  app.innerHTML = `<div class="vazio estreito"><h1>Página não encontrada</h1><p>Esse endereço não existe ou você não tem acesso a ele.</p><a class="btn" href="#/">Ir para o início</a></div>`;
}

function telaSemAcesso(app) {
  app.innerHTML = `<div class="vazio estreito"><h1>Sem acesso</h1><p>Esta parte é só da administração.</p><a class="btn" href="#/">Ir para o início</a></div>`;
}

function irPara(hash) {
  if (location.hash === hash) navegar();
  else location.hash = hash;
}

function itensMenu() {
  const eu = Dados.eu;
  if (!eu) return [['#/', 'casa', 'Início'], ['#/buscar', 'trator', 'Máquinas'], ['#/login', 'pessoa', 'Entrar']];
  if (eu.papel === 'admin') {
    return [['#/admin', 'painel', 'Painel'], ['#/admin/usuarios', 'grupo', 'Usuários'], ['#/admin/maquinas', 'trator', 'Máquinas'], ['#/admin/reservas', 'calendario', 'Aluguéis'], ['#/perfil', 'pessoa', 'Perfil']];
  }
  return [['#/', 'casa', 'Início'], ['#/alugueis', 'calendario', 'Meus aluguéis'], ['#/minhas-maquinas', 'trator', 'Minhas máquinas', Dados.pedidosNovos()], ['#/perfil', 'pessoa', 'Perfil']];
}

function atualizarMenu() {
  const rota = location.hash || '#/';
  const ativo = (alvo) => {
    if (alvo === '#/') return ['#/', '#'].includes(rota) || (!!Dados.eu && rota.startsWith('#/maquina/'));
    if (alvo === '#/buscar') return rota === '#/buscar' || rota.startsWith('#/maquina/');
    if (alvo === '#/admin') return rota === '#/admin';
    if (alvo === '#/minhas-maquinas') return rota === alvo || rota.startsWith('#/anunciar');
    return rota.startsWith(alvo);
  };
  document.getElementById('menu').innerHTML = itensMenu()
    .map(([alvo, ic, rotulo, contador]) => `<a href="${alvo}" class="${ativo(alvo) ? 'ativo' : ''}">${icone(ic)}<span>${rotulo}</span>${contador ? `<b class="contador">${contador}</b>` : ''}</a>`)
    .join('');
  const eu = Dados.eu;
  document.getElementById('quem').innerHTML = eu ? `<span class="avatar pequeno">${esc(eu.nome.charAt(0))}</span> ${esc(primeiroNome(eu.nome))}${eu.papel === 'admin' ? ' · Admin' : ''}` : '';
  document.body.classList.toggle('sem-menu', !eu && ['#/login', '#/entrar'].includes(rota));
  document.body.classList.toggle('na-inicial', !eu && ['#/', '#'].includes(rota));
  document.body.classList.toggle('deslogado', !eu);
  document.getElementById('acoes-topo').innerHTML = eu ? '' :
    `<a href="#/buscar" class="topo-maquinas">Máquinas</a><a href="#/login" class="topo-entrar">Entrar</a><a href="#/cadastro" class="topo-comecar">Começar agora</a>`;
}

function navegar() {
  const app = document.getElementById('app');
  const hash = location.hash || '#/';
  atualizarMenu();
  window.scrollTo(0, 0);
  for (const [padrao, tela, acesso] of ROTAS) {
    const achou = hash.match(padrao);
    if (!achou) continue;
    const eu = Dados.eu;
    if (acesso !== 'todos' && !eu) return exigirLogin(app);
    if (acesso === 'admin' && eu.papel !== 'admin') return telaSemAcesso(app);
    if (acesso === 'usuario' && eu.papel === 'admin') return irPara('#/admin');
    return tela(app, achou[1]);
  }
  telaNaoEncontrada(app);
}

(async function iniciar() {
  try {
    await Dados.carregar();
  } catch {
    // Sessão vencida (o servidor reiniciou): tenta de novo sem login.
    try {
      Api.guardarToken(null);
      await Dados.carregar();
    } catch {
      document.getElementById('app').innerHTML = '<div class="vazio estreito"><h1>Servidor desligado</h1><p>Rode <code>node server.js</code> na pasta do projeto e abra http://localhost:3000.</p></div>';
      return;
    }
  }
  window.addEventListener('hashchange', navegar);
  navegar();
})();

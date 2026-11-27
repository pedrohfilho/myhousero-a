// Guia "Saiba mais das máquinas": explicação simples de cada tipo, para quem está começando.

const GUIA = {
  trator: {
    resumo: 'A máquina que faz força na fazenda. Sozinho ele não planta nem colhe: ele puxa e movimenta as outras máquinas.',
    faz: [
      'Puxa a grade, a plantadeira, o distribuidor de adubo e a carreta.',
      'Leva carga e ajuda no dia a dia da fazenda.',
      'A força é medida em cavalos (cv): quanto maior a área e o implemento, mais cv precisa.',
    ],
    quando: 'Geralmente é a primeira máquina do pequeno produtor. Se você já tem um, talvez só precise alugar o implemento.',
    tamanho: 'Até 120 cv: áreas pequenas. De 200 a 370 cv: áreas grandes e implementos largos.',
    trator: false,
  },
  colheitadeira: {
    resumo: 'Colhe a lavoura de grãos: corta a planta, separa o grão da palha e guarda o grão no tanque.',
    faz: [
      'Colhe soja, milho, sorgo e outros grãos.',
      'Faz em poucas horas o que levaria dias de serviço manual.',
      'A parte da frente (plataforma) muda conforme a lavoura: uma para soja e outra para milho.',
    ],
    quando: 'É usada só na colheita, poucas semanas por ano. Por isso, para muita gente alugar sai mais barato que comprar. Vale pedir com operador.',
    tamanho: 'Quanto mais larga a plataforma, mais área colhe por dia.',
    trator: false,
  },
  pulverizador: {
    resumo: 'Aplica o veneno da lavoura (defensivo) e o adubo líquido em gotas, por igual, com barras bem largas.',
    faz: [
      'Combate praga, doença e mato na hora certa.',
      'Pode andar sozinho (autopropelido) ou ser puxado por trator.',
      'Com GPS, não passa duas vezes no mesmo lugar e economiza produto.',
    ],
    quando: 'Usado várias vezes na mesma safra. Se a praga aparecer, alugar rápido evita perder a lavoura.',
    tamanho: 'Barras de 24 a 36 metros cobrem muita área por dia.',
    trator: false,
  },
  plantadeira: {
    resumo: 'Planta a semente na distância e na fundura certas, e coloca o adubo junto.',
    faz: [
      'Abre o sulco, solta a semente e o adubo e fecha a terra.',
      'Planta várias linhas de uma vez; o número de linhas diz a largura.',
      'Deixa a lavoura uniforme, o que ajuda na hora de colher.',
    ],
    quando: 'Plantar na época certa da chuva faz muita diferença. Alugar garante que você planta na hora, sem esperar a vez.',
    tamanho: 'Mais linhas plantam mais rápido, mas pedem um trator mais forte.',
    trator: true,
  },
  'colhedora-algodao': {
    resumo: 'Máquina feita só para colher algodão: puxa o capulho da planta sem estragar a fibra.',
    faz: [
      'Colhe o algodão e guarda no cesto.',
      'Alguns modelos já enrolam o algodão em fardos redondos, prontos para levar.',
    ],
    quando: 'É uma máquina muito cara e usada pouco tempo no ano. Para quem planta pouco algodão, alugar é o caminho.',
    tamanho: 'Modelos grandes colhem 6 linhas de uma vez.',
    trator: false,
  },
  distribuidor: {
    resumo: 'Espalha calcário, gesso e adubo em pó ou em grão por toda a área.',
    faz: [
      'Corrige o solo ácido do cerrado com calcário.',
      'Aduba a área de uma vez, antes de plantar.',
      'Joga o produto por igual, numa faixa larga.',
    ],
    quando: 'Usado antes do plantio, poucas vezes por ano. Ótimo para alugar.',
    tamanho: 'Medido pela carga (em quilos ou litros) que leva por vez.',
    trator: true,
  },
  carreta: {
    resumo: 'Carreta grande que recebe os grãos da colheitadeira ali mesmo na lavoura.',
    faz: [
      'Leva os grãos da lavoura até o caminhão.',
      'A colheitadeira não precisa parar para descarregar: a colheita rende mais.',
    ],
    quando: 'Vale junto com a colheitadeira, nos dias de colheita.',
    tamanho: 'Medida em litros ou toneladas de grão por viagem.',
    trator: true,
  },
  implemento: {
    resumo: 'Peças puxadas pelo trator para preparar a terra antes de plantar.',
    faz: [
      'Grade aradora: quebra os torrões e mistura a palha na terra.',
      'Grade niveladora: deixa o chão liso para a plantadeira.',
      'Subsolador: rompe a camada dura do fundo, para a raiz crescer e a água entrar.',
    ],
    quando: 'Usado na preparação da área. Quem já tem trator aluga só o implemento.',
    tamanho: 'Mais discos ou hastes fazem mais área, mas pedem mais força do trator.',
    trator: true,
  },
};

function telaGuia(app, abrir) {
  const d = Dados.d;
  const faixaPreco = (slug) => {
    const precos = d.maquinas.filter((m) => m.categoria === slug && m.status === 'publicada').map((m) => m.diariaCentavos);
    if (!precos.length) return '';
    return `De ${brlCurto(Math.min(...precos))} a ${brlCurto(Math.max(...precos))} por dia (${precos.length} para alugar)`;
  };

  app.innerHTML = `
    <a href="#/" class="voltar">${icone('voltar')} Voltar</a>
    <h1>Saiba mais das máquinas</h1>
    <p class="muted">Toque em uma máquina para entender o que ela faz e quando vale a pena alugar.</p>
    <div class="guia">
      ${d.categorias.map((c) => {
        const g = GUIA[c.slug];
        if (!g) return '';
        return `<details class="guia-item" id="guia-${c.slug}" ${abrir === c.slug ? 'open' : ''}>
          <summary>
            <span class="guia-foto">${fotoCategoria(c.slug)}</span>
            <span class="guia-titulo"><strong>${esc(c.nome)}</strong><small>${esc(g.resumo)}</small></span>
          </summary>
          <div class="guia-corpo">
            <h3>O que faz</h3>
            <ul>${g.faz.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
            <h3>Quando vale a pena alugar</h3>
            <p>${esc(g.quando)}</p>
            <h3>Tamanho</h3>
            <p>${esc(g.tamanho)}</p>
            <p class="dica">${g.trator ? `${icone('trator')} <strong>Precisa de trator</strong> para puxar.` : `${icone('check')} <strong>Anda sozinha</strong>, não precisa de trator.`}</p>
            ${faixaPreco(c.slug) ? `<p class="guia-preco">${icone('dinheiro')} ${faixaPreco(c.slug)}</p>` : ''}
            <button class="btn" data-ver="${c.slug}">Ver ${esc(c.nome.toLowerCase())} para alugar</button>
          </div>
        </details>`;
      }).join('')}
    </div>`;

  // Abre direto na máquina pedida (#/guia/trator)
  if (abrir) app.querySelector(`#guia-${abrir}`)?.scrollIntoView({ block: 'start' });

  app.querySelectorAll('[data-ver]').forEach((b) =>
    b.addEventListener('click', () => {
      filtros.categoria = b.dataset.ver;
      guardarFiltros();
      irPara(Dados.eu ? '#/' : '#/buscar');
    }),
  );
}

// Tela de boas-vindas (#/): primeira tela para quem ainda não entrou.
// Usa só HTML, CSS e os ícones de desenhos.js: nada de biblioteca externa.

function telaBoasVindas(app) {
  const chip = (ic, texto) => `<span class="bv-chip">${icone(ic)}${texto}</span>`;
  app.innerHTML = `
  <div class="bv">
    <section class="bv-hero">
      <div class="bv-hero-texto">
        <span class="bv-badge">${icone('local')} Oeste da Bahia · Polo MATOPIBA</span>
        <h1 class="bv-titulo">Conectamos a máquina parada no galpão à safra que não pode esperar.</h1>
        <p class="bv-sub">Alugue tratores, colheitadeiras e pulverizadores verificados por raio de distância, com pagamento protegido via Pix, vistoria digital e funcionamento mesmo sem sinal no campo.</p>
        <div class="bv-botoes">
          <a class="bv-btn bv-btn-cta" href="#/login">Acessar Plataforma</a>
          <button type="button" class="bv-btn bv-btn-contorno" id="bv-como">Conhecer como funciona</button>
        </div>
      </div>
      <figure class="bv-cartao-maquina" aria-label="Exemplo de máquina disponível">
        <img src="img/maquinas/colheitadeira.jpg" alt="Colheitadeira trabalhando na lavoura" width="640" height="480" loading="eager">
        <figcaption>
          <div class="bv-cm-topo"><strong>Colheitadeira</strong><span class="bv-disp"><i></i>Disponível hoje</span></div>
          <p class="bv-cm-local">${icone('local')} Luís Eduardo Magalhães – BA</p>
          <div class="bv-chips">${chip('mira', 'Raio 18 km')}${chip('escudo', 'Dono verificado')}${chip('check', 'Offline Ready')}</div>
          <small class="bv-exemplo">Exemplo ilustrativo</small>
        </figcaption>
      </figure>
    </section>

    <section class="bv-secao" id="bv-como-funciona">
      <h2 class="bv-h2">Feito para os dois lados do campo</h2>
      <div class="bv-perfis">
        <article class="bv-perfil">
          <span class="bv-ic">${icone('folha')}</span>
          <h3>Para o Produtor Rural <small>Locatário</small></h3>
          <p>Não perca a janela da chuva. Encontre maquinário disponível perto da sua fazenda com diária transparente e reserva segura.</p>
        </article>
        <article class="bv-perfil">
          <span class="bv-ic">${icone('trator')}</span>
          <h3>Para o Proprietário de Frota <small>Locador</small></h3>
          <p>Transforme tempo ocioso no galpão em receita previsível, com vistoria fotográfica na entrega e garantia financeira.</p>
        </article>
      </div>
    </section>

    <section class="bv-secao">
      <h2 class="bv-h2">Tecnologia pensada para o interior</h2>
      <div class="bv-difs">
        <article class="bv-dif">
          <span class="bv-ic bv-ic-ambar">${icone('relogio')}</span>
          <h3>Modo Offline no Campo (PWA) <em class="bv-tag">Em implantação</em></h3>
          <p>Consulte reservas e registre vistorias mesmo sem internet; tudo sincroniza automaticamente quando o sinal voltar.</p>
        </article>
        <article class="bv-dif">
          <span class="bv-ic bv-ic-ambar">${icone('mira')}</span>
          <h3>Busca por Raio Geográfico</h3>
          <p>Filtre máquinas próximas à propriedade para reduzir custo e tempo de deslocamento em prancha.</p>
        </article>
        <article class="bv-dif">
          <span class="bv-ic bv-ic-ambar">${icone('escudo')}</span>
          <h3>Pix Protegido &amp; Vistoria Digital <em class="bv-tag">Em implantação</em></h3>
          <p>Pagamento com custódia segura e checklist fotográfico antes e depois da operação.</p>
        </article>
      </div>
    </section>

    <section class="bv-final">
      <h2>Pronto para testar o Conecta Campos?</h2>
      <a class="bv-btn bv-btn-cta" href="#/login">Entrar no Protótipo →</a>
    </section>
  </div>`;

  app.querySelector('#bv-como').addEventListener('click', () => {
    const alvo = app.querySelector('#bv-como-funciona');
    const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const topo = alvo.getBoundingClientRect().top + window.scrollY - (document.querySelector('.cabecalho')?.offsetHeight || 0) - 12;
    window.scrollTo({ top: topo, behavior: suave ? 'smooth' : 'auto' });
  });
}

// Conversa com o servidor, dados da pessoa logada e funções de apoio usadas em todas as telas.

const Api = {
  token: localStorage.getItem('cc_token'),

  guardarToken(token) {
    this.token = token;
    if (token) localStorage.setItem('cc_token', token);
    else localStorage.removeItem('cc_token');
  },

  async chamar(metodo, rota, corpo) {
    const cabecalhos = { 'Content-Type': 'application/json' };
    if (this.token) cabecalhos.Authorization = `Bearer ${this.token}`;
    let resposta;
    try {
      resposta = await fetch(`/api${rota}`, { method: metodo, headers: cabecalhos, body: corpo ? JSON.stringify(corpo) : undefined });
    } catch {
      throw new Error('Sem conexão com o servidor. Confira a internet e tente de novo.');
    }
    const dados = resposta.status === 204 ? null : await resposta.json().catch(() => null);
    if (resposta.status === 401 && this.token && rota !== '/entrar') this.guardarToken(null); // sessão venceu
    if (!resposta.ok) throw new Error(dados?.erro || 'Não deu certo. Tente de novo.');
    return dados;
  },
};

const Dados = {
  d: null,

  async carregar() {
    this.d = await Api.chamar('GET', '/dados');
  },

  get eu() { return this.d?.usuario ?? null; },
  get admin() { return this.eu?.papel === 'admin'; },

  usuario(id) { return this.d.usuarios.find((u) => u.id === id); },
  maquina(id) { return this.d.maquinas.find((m) => m.id === id); },
  reserva(id) { return this.d.reservas.find((r) => r.id === id); },
  municipio(nome) { return this.d.municipios.find((m) => m.nome === nome); },
  nomeCategoria(slug) { return this.d.categorias.find((c) => c.slug === slug)?.nome ?? slug; },
  nomeCultura(slug) { return this.d.culturas.find((c) => c.slug === slug)?.nome ?? slug; },
  nomeSolo(slug) { return this.d.solos.find((s) => s.slug === slug)?.nome ?? slug; },

  // A máquina está livre entre as datas? (o dia da devolução fica livre)
  livre(maquinaId, inicio, fim) {
    return !this.d.ocupacoes.some((o) => o.maquinaId === maquinaId && o.inicio < fim && inicio < o.fim);
  },
  ocupacoes(maquinaId) { return this.d.ocupacoes.filter((o) => o.maquinaId === maquinaId); },
  avaliacoes(maquinaId) { return this.d.avaliacoes.filter((a) => a.maquinaId === maquinaId); },
  nota(maquinaId) {
    const lista = this.avaliacoes(maquinaId);
    if (!lista.length) return null;
    return Math.round((lista.reduce((s, a) => s + a.nota, 0) / lista.length) * 10) / 10;
  },
  pedidosNovos() {
    return this.eu ? this.d.reservas.filter((r) => r.donoId === this.eu.id && r.status === 'aguardando_aceite').length : 0;
  },
};

// Chama o servidor, recarrega os dados e redesenha a tela. Mostra o erro em português se falhar.
async function executar(metodo, rota, corpo, mensagemOk) {
  try {
    const resposta = await Api.chamar(metodo, rota, corpo);
    await Dados.carregar();
    if (mensagemOk) avisar(mensagemOk);
    return resposta ?? true;
  } catch (e) {
    avisar(e.message, 'erro');
    if (!Api.token && Dados.eu) {
      await Dados.carregar().catch(() => {});
      location.hash = '#/entrar';
    }
    return null;
  }
}

// ---------- Apoio ----------

function brl(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// R$ 3.100 (sem centavos quando é valor redondo)
function brlCurto(centavos) {
  return centavos % 100 === 0 ? `R$ ${(centavos / 100).toLocaleString('pt-BR')}` : brl(centavos);
}

function dataBR(iso) {
  if (!iso) return '';
  if (iso.length === 10) return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR');
  return new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

// "seg., 30 de nov."
function dataCurta(iso) {
  return new Date(iso + 'T00:00:00').toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
}

function hojeISO(somarDias = 0) {
  const d = new Date();
  d.setDate(d.getDate() + somarDias);
  return d.toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local
}

function primeiroNome(nome) {
  return String(nome || '').split(' ')[0];
}

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

// Escapa texto antes de colocar no HTML.
function esc(valor) {
  return String(valor ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

function avisar(texto, tipo = 'ok') {
  const el = document.getElementById('aviso');
  el.textContent = texto;
  el.className = `aviso aviso-${tipo} visivel`;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => el.classList.remove('visivel'), 4000);
}

function opcoes(lista, selecionado, vazio) {
  const inicio = vazio ? `<option value="">${esc(vazio)}</option>` : '';
  return inicio + lista.map((i) => `<option value="${esc(i.slug ?? i.nome)}" ${(i.slug ?? i.nome) === selecionado ? 'selected' : ''}>${esc(i.nome)}</option>`).join('');
}

function etiquetaStatus(status) {
  return `<span class="status status-${status}">${STATUS[status]}</span>`;
}

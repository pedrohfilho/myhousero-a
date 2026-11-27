// Fotos das máquinas e ícones.
// Uma foto de exemplo por tipo de máquina (Wikimedia Commons, uso livre; créditos em #/creditos).

const FOTOS = ['trator', 'colheitadeira', 'pulverizador', 'plantadeira', 'colhedora-algodao', 'distribuidor', 'carreta', 'implemento'];

function caminhoFoto(categoria) {
  return `img/maquinas/${FOTOS.includes(categoria) ? categoria : 'trator'}.jpg`;
}

function fotoMaquina(m) {
  return `<img class="foto" src="${caminhoFoto(m.categoria)}" alt="${esc(`${Dados.nomeCategoria(m.categoria)} ${m.marca} ${m.modelo}`)}" loading="lazy" width="960" height="720">`;
}

function fotoCategoria(slug) {
  return `<img class="foto" src="${caminhoFoto(slug)}" alt="" loading="lazy" width="960" height="720">`;
}

const CREDITOS_FOTOS = [
  ['Tratores', 'Kenneth Allen', 'CC BY-SA 2.0', 'https://commons.wikimedia.org/wiki/File:John_Deere_tractor,_Ballygowan_-_geograph.org.uk_-_7867205.jpg'],
  ['Colheitadeiras', 'Valerie Everett', 'CC BY-SA 2.0', 'https://commons.wikimedia.org/wiki/File:Case_IH_combine_harvesting_soybeans.jpg'],
  ['Pulverizadores', 'ShellieChatt', 'CC BY-SA 4.0', 'https://commons.wikimedia.org/wiki/File:Self_Propelled_Sprayer_made_by_Equipment_Technologies.jpg'],
  ['Plantadeiras', 'Kowloonese', 'CC BY 3.0', 'https://commons.wikimedia.org/wiki/File:John_Deere_Planter_with_Case_IH_Tractor.JPG'],
  ['Colhedoras de algodão', 'Alabama Extension', 'CC0', 'https://commons.wikimedia.org/wiki/File:Cotton_Picker_Harvesting_Cotton.jpg'],
  ['Distribuidores de adubo', 'Tim Sheerman-Chase', 'CC BY 2.0', 'https://commons.wikimedia.org/wiki/File:Ford_Tractor_with_Cavallo_pxt_490_Fertilizer_Spreader.jpg'],
  ['Carretas graneleiras', 'clint mcmanaman', 'CC BY 2.0', 'https://commons.wikimedia.org/wiki/File:John_Deere_8100_with_grain_cart.jpg'],
  ['Grades e implementos', 'Kowloonese', 'CC BY 3.0', 'https://commons.wikimedia.org/wiki/File:Disc_harrow_by_Case_IH.JPG'],
];

// ---------- Ícones (traço simples) ----------
const ICONES = {
  casa: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  trator: '<circle cx="7" cy="16" r="4"/><circle cx="18" cy="17" r="2.5"/><path d="M4 12V5h6l2 7h6l2 3"/><path d="M10 5v7"/>',
  pessoa: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
  painel: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="5" rx="1"/><rect x="13" y="10" width="8" height="11" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/>',
  grupo: '<circle cx="9" cy="8" r="3.5"/><path d="M2 20c.8-3.5 3.5-5 7-5s6.2 1.5 7 5"/><circle cx="17.5" cy="7.5" r="2.5"/><path d="M18 12.5c2.3.3 3.6 1.7 4 4"/>',
  lista: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>',
  local: '<path d="M12 21s-7-6.5-7-12a7 7 0 0114 0c0 5.5-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',
  mira: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
  busca: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  check: '<path d="M4 12l5 5L20 6"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  sair: '<path d="M15 4h4v16h-4"/><path d="M10 8l-4 4 4 4M6 12h10"/>',
  voltar: '<path d="M15 18l-6-6 6-6"/>',
  caminhao: '<rect x="2" y="7" width="12" height="9" rx="1"/><path d="M14 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  estrela: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
  escudo: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
  telefone: '<path d="M5 3h4l2 5-2.5 1.5a11 11 0 005 5L15 12l5 2v4a2 2 0 01-2 2A16 16 0 013 5a2 2 0 012-2"/>',
  dinheiro: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v4M12 17v.5"/>',
  olho: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  compartilhar: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.5l6.8-4M8.6 13.5l6.8 4"/>',
  ferramenta: '<path d="M14.7 6.3a4 4 0 00-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 005.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  folha: '<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19l7-7"/>',
};

function icone(nome, classe = 'ic') {
  return `<svg class="${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONES[nome] || ''}</svg>`;
}

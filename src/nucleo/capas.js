// Ícones dos grupos da trilha do módulo 5. Desenhos próprios, só em SVG (sem arquivos de imagem):
// carregam na hora, funcionam offline e usam as cores da marca (azul-marinho, amarelo e branco).
// Ficam ao lado do nome do grupo como enfeite (aria-hidden): o texto de verdade continua sendo HTML.

const NAVY = '#0A1A3A'
const NAVY2 = '#12285A'
const AZUL = '#284f93'
const AMARELO = '#FFC400'

// Ícones 64x64 dos grupos do módulo 5, na mesma ordem em que aparecem na trilha.
const ico = (corpo) =>
  `<svg viewBox="0 0 64 64" width="44" height="44" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false"><rect width="64" height="64" rx="14" fill="${NAVY2}"/>${corpo}</svg>`

const ICONES = [
  // Fiscalização, multas e processo: documento com selo
  ico(`<rect x="16" y="11" width="32" height="42" rx="4" fill="#fff"/><rect x="22" y="19" width="20" height="3" rx="1.5" fill="${AZUL}"/><rect x="22" y="26" width="20" height="3" rx="1.5" fill="#c8d4f0"/><rect x="22" y="33" width="12" height="3" rx="1.5" fill="#c8d4f0"/><circle cx="42" cy="43" r="9" fill="${AMARELO}"/><path d="M37.5 43 l3.5 3.5 l6 -7" stroke="${NAVY}" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  // Habilitação, registro e identificação: placa de veículo
  ico(`<rect x="8" y="20" width="48" height="26" rx="5" fill="#fff"/><rect x="8" y="20" width="48" height="8" rx="5" fill="${AZUL}"/><rect x="8" y="24" width="48" height="4" fill="${AZUL}"/><text x="32" y="43" text-anchor="middle" font-size="10" font-weight="800" fill="${NAVY}" font-family="inherit">ABC1D23</text>`),
  // Cargas, pesos e dimensões: caminhão
  ico(`<rect x="7" y="19" width="31" height="23" rx="3" fill="#e9eefb"/><path d="M40 25 h9 q3 0 5 3 l4 6 v8 h-18 z" fill="${AMARELO}"/><rect x="44" y="28" width="7" height="6" fill="${NAVY2}"/><rect x="7" y="42" width="51" height="3" fill="${AZUL}"/><circle cx="19" cy="46" r="6" fill="${NAVY}" stroke="#9fb3d8" stroke-width="2"/><circle cx="48" cy="46" r="6" fill="${NAVY}" stroke="#9fb3d8" stroke-width="2"/>`),
  // O veículo: equipamentos e segurança: triângulo de emergência
  ico(`<path d="M32 11 L55 50 H9 Z" fill="${AMARELO}" stroke="#fff" stroke-width="3" stroke-linejoin="round"/><rect x="29.5" y="26" width="5" height="13" rx="2" fill="${NAVY}"/><circle cx="32" cy="44" r="3" fill="${NAVY}"/>`),
  // Sinalização: poste com placas
  ico(`<rect x="30" y="12" width="4" height="42" fill="#9fb3d8"/><circle cx="32" cy="20" r="10" fill="#fff" stroke="#d6322b" stroke-width="3"/><rect x="27" y="19" width="10" height="3" fill="${NAVY}"/><path d="M32 33 L43 41 L32 49 L21 41 Z" fill="${AMARELO}" stroke="#fff" stroke-width="2"/>`),
  // Plano nacional e artigos finais: bandeira
  ico(`<rect x="19" y="10" width="4" height="44" fill="#9fb3d8"/><path d="M23 12 H51 L44 23 L51 34 H23 Z" fill="${AMARELO}"/><path d="M29 18 h11 M29 25 h8" stroke="${NAVY}" stroke-width="3" stroke-linecap="round"/>`),
]

/** Ícone do grupo pela posição dele na trilha; vazio se não houver. */
export function iconeGrupo(indice) {
  return ICONES[indice] || ''
}

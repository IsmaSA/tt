export interface Paper { doi: string; title: string; authors: string; authorCount: number; position: number; journal: string; year: number; volume: string; issue: string; pages: string; openAccess: boolean; citations: number; themes: string[] }
const bold = (s: string) => s.replace(/Soto I\b/g, '<b>Soto I</b>');
/** Long author lists are shortened; Ismael's place in them is always stated. */
export function authorsHtml(p: Paper) {
  if (p.authorCount <= 9) return bold(p.authors);
  const shown = /Soto I\b/.test(p.authors);
  const [head, last] = p.authors.split(' … ');
  const me = shown ? '' : ' <b>Soto I</b> …';
  return `${bold(head)} …${me} ${bold(last)} (${p.authorCount} authors)`;
}
export const source = (p: Paper) =>
  `${p.journal} ${p.volume ? p.volume + (p.issue && !/^e|\D{3}/.test(p.issue) ? `(${p.issue})` : '') + (p.pages ? `: ${p.pages}` : '') + ', ' : ''}${p.year}`;

/** Scientific names are set in italics wherever a title is shown. Add new ones here. */
const TAXA = ['Xironogiton victoriensis', 'Dreissena polymorpha', 'Procambarus clarkii', 'Pacifastacus leniusculus', 'Procambarus virginalis', 'Lepidodactylus lugubris', 'Pomacea canaliculata', 'Chelydra serpentina', 'Macrochelys temminckii', 'Gambusia holbrooki', 'Acheta domesticus', 'Dikerogammarus villosus', 'Alburnoides'];
const taxa = new RegExp(TAXA.join('|'), 'g');
export const titleHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(taxa, '<i>$&</i>');

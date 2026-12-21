import { parseFragment, type DefaultTreeAdapterTypes } from 'parse5';
import { textOf } from './excerpt';

export interface DialogueIndexEntry {
  id: string;
  title: string;
  round?: number;
  excerpt?: string;
}

export function dialogueIndex(
  html: string,
  rounds: { id: string; title: string }[],
): DialogueIndexEntry[] {
  const roundEntries = new Map(
    rounds.map(({ id, title }, index) => [id, { id, title, round: index + 1 }]),
  );
  const entries: DialogueIndexEntry[] = [];
  const prose = (node: DefaultTreeAdapterTypes.Node) =>
    textOf(node).replace(/\s+/g, ' ').trim();

  function visit(node: DefaultTreeAdapterTypes.Node) {
    if ('tagName' in node) {
      const attribute = (name: string) =>
        node.attrs.find((attr) => attr.name === name)?.value;
      if (
        attribute('data-pagefind-ignore') !== undefined ||
        attribute('data-footnotes') !== undefined ||
        ['summary', 'pre'].includes(node.tagName)
      )
        return;

      const id = attribute('id');
      const round = id && roundEntries.get(id);
      if (round) entries.push(round);
      if (id && /^h[1-6]$/.test(node.tagName)) {
        const title = prose(node);
        if (title) entries.push({ id, title });
        return;
      }

      if (['p', 'li'].includes(node.tagName)) {
        const entry = entries.at(-1);
        if (entry && !entry.excerpt) {
          const passage = prose(node);
          const excerpt = entry.round
            ? passage.replace(entry.title, '').trim()
            : passage;
          const characters = Array.from(excerpt);
          if (characters.length)
            entry.excerpt =
              characters.length > 140
                ? characters.slice(0, 139).join('').trimEnd() + '…'
                : excerpt;
        }
      }
    }
    if ('childNodes' in node) node.childNodes.forEach(visit);
  }

  visit(parseFragment(html));
  return entries;
}

// The markup that some texts in copy/ may have: a link as [text](/address/), and *italics*.
// Only these have it, each shown by Words.astro. Any other text is printed as it stands.
export const rich = ['hero.text', 'dial.mix', 'catalog.order', 'catalog.begin'];
export type Part = string | { text: string; href?: string };

export const parts = (text: string): Part[] =>
  text
    .split(/(\[[^\]]+\]\([^)]+\)|\*[^*]+\*)/)
    .filter(Boolean)
    .map((part) => {
      const [, link, href, italic] = /^\[(.+)\]\((.+)\)$|^\*(.+)\*$/.exec(part) ?? [];
      return link ? { text: link, href } : italic ? { text: italic } : part;
    });

// So that a screen reader says it as Latin.
export const langOf = (text: string) => (/^sine ferro$/i.test(text) ? 'la' : undefined);

/**
 * La recherche floue : un nom se retrouve sans egard a la casse, aux accents, a l'ordre
 * des mots ni a une faute de frappe. « dvlp couche » ne trouve rien, mais « developpe »,
 * « COUCHE dev » ou « devlope » trouvent tous « Développé couché ».
 */

/** Le texte replie : sans accents, en minuscules, ligatures ouvertes (« œ » → « oe »). */
export function fold(text: string): string {
  return text
    .normalize('NFKD')
    .replaceAll(/[̀-ͯ]/gu, '')
    .toLowerCase()
    .replaceAll('œ', 'oe')
    .replaceAll('æ', 'ae');
}

/** Les mots d'un texte replie : tout ce qui n'est ni lettre ni chiffre les separe. */
export const words = (text: string) =>
  fold(text)
    .split(/[^a-z0-9]+/u)
    .filter(Boolean);

/** Distance d'edition, une inversion de deux lettres voisines comptant pour une faute. */
function distance(a: string, b: string): number {
  const rows = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (__, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, rows[i - 2][j - 2] + 1);
      }
      rows[i][j] = best;
    }
  }
  return rows[a.length][b.length];
}

/** Les fautes tolerees : aucune sous 4 lettres, une jusqu'a 6, deux au-dela. */
const tolerance = (token: string) => (token.length < 4 ? 0 : token.length < 7 ? 1 : 2);

/**
 * Le cout d'un mot tape face a un nom : 0 s'il commence un mot, 1 s'il y figure,
 * 2 + fautes s'il ressemble au debut d'un mot, `null` s'il n'y est pas.
 */
function tokenCost(token: string, target: string[], whole: string): number | null {
  if (target.some((word) => word.startsWith(token))) return 0;
  if (whole.includes(token)) return 1;
  const allowed = tolerance(token);
  if (allowed === 0) return null;
  let best = Infinity;
  for (const word of target) {
    for (const length of [token.length - 1, token.length, token.length + 1]) {
      best = Math.min(best, distance(token, word.slice(0, length)));
    }
  }
  return best <= allowed ? 2 + best : null;
}

/**
 * Les elements dont le texte (`textOf`) repond a la saisie, les plus proches d'abord (a
 * egalite, dans l'ordre alphabetique de ce texte). Chaque mot tape doit s'y retrouver ; une
 * saisie vide ne propose rien.
 */
export function searchBy<T>(
  items: T[],
  query: string,
  textOf: (item: T) => string,
  limit = Infinity,
): T[] {
  const tokens = words(query);
  if (tokens.length === 0) return [];
  const scored: Array<{ item: T; text: string; score: number }> = [];
  for (const item of items) {
    const text = textOf(item);
    const target = words(text);
    const whole = target.join(' ');
    let score = 0;
    for (const token of tokens) {
      const cost = tokenCost(token, target, whole);
      if (cost === null) {
        score = -1;
        break;
      }
      score += cost;
    }
    if (score >= 0) scored.push({ item, text, score });
  }
  return scored
    .toSorted((a, b) => a.score - b.score || a.text.localeCompare(b.text, 'fr'))
    .slice(0, limit)
    .map((row) => row.item);
}

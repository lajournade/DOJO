/**
 * Les programmes ont porte une famille (`goal` : force, hypertrophie ou endurance). Elle ne
 * pilotait que les fourchettes d'un exercice neuf ; l'hypertrophie est devenue la seule
 * reference du dojo, et la famille a disparu. Un fichier ancien, ou une file d'appareil
 * restee sur l'ancienne version, peut encore en porter une : elle s'efface ici.
 *
 * @import { Program } from '../src/types'
 */

/**
 * Le programme sans sa famille. Rend l'objet d'origine s'il n'y a rien a retirer (le
 * chargement s'en sert pour savoir s'il faut reecrire le fichier).
 * @param {Program & { goal?: unknown }} program
 * @returns {Program}
 */
export function withoutGoal(program) {
  if (!Object.hasOwn(program, 'goal')) return program;
  const copy = { ...program };
  delete copy.goal;
  return copy;
}

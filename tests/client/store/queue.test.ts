import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Op } from '../../../src/types';

/**
 * La file d'envoi : persistee dans localStorage, partagee entre onglets, et jamais
 * perdue — meme quand le stockage refuse d'ecrire.
 */
const op = (id: string): Op => ({ opId: id, type: 'log.remove', payload: { logId: 'x' } });

async function file() {
  vi.resetModules();
  return (await import('../../../src/store/queue')).queue;
}

describe('la file', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('empile, relit depuis le stockage et retire seulement ce qui a ete envoye', async () => {
    const queue = await file();
    queue.push(op('a'));
    queue.push(op('b'));
    expect(JSON.parse(localStorage.getItem('dojo.queue.v1') ?? '[]')).toHaveLength(2);
    const envoyees = queue.all();
    queue.push(op('c'));
    queue.drop(envoyees);
    expect(queue.all().map((o) => o.opId)).toEqual(['c']);
    expect(queue.size).toBe(1);
  });

  it('partage la file avec un autre onglet : elle est relue a chaque acces', async () => {
    const queue = await file();
    queue.push(op('a'));
    // Un autre onglet de la meme origine ecrit dans le meme stockage.
    localStorage.setItem('dojo.queue.v1', JSON.stringify([op('a'), op('b')]));
    expect(queue.all().map((o) => o.opId)).toEqual(['a', 'b']);
  });

  it("continue en memoire quand le stockage refuse d'ecrire, puis y revient", async () => {
    const queue = await file();
    queue.push(op('a'));
    const ecrire = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    queue.push(op('b'));
    // Rien n'est perdu : l'envoi suivant trouvera les deux operations.
    expect(queue.all().map((o) => o.opId)).toEqual(['a', 'b']);
    ecrire.mockRestore();
    queue.push(op('c'));
    expect(
      JSON.parse(localStorage.getItem('dojo.queue.v1') ?? '[]').map((o: Op) => o.opId),
    ).toEqual(['a', 'b', 'c']);
  });

  it('ignore un stockage illisible plutot que de bloquer la seance', async () => {
    localStorage.setItem('dojo.queue.v1', '{casse');
    const queue = await file();
    expect(queue.all()).toEqual([]);
    queue.push(op('a'));
    expect(queue.size).toBe(1);
  });

  it('met de cote une operation refusee, et ne fait rien pour une inconnue', async () => {
    const queue = await file();
    queue.push(op('a'));
    queue.push(op('b'));
    expect(queue.reject('b')?.opId).toBe('b');
    expect(queue.reject('z')).toBeNull();
    expect(queue.all().map((o) => o.opId)).toEqual(['a']);
    expect(queue.rejected().map((o) => o.opId)).toEqual(['b']);
  });
});

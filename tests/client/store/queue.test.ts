import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lireOps } from '../../support/stockage';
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
    queue.enqueue(op('a'));
    queue.enqueue(op('b'));
    expect(lireOps()).toHaveLength(2);
    const envoyees = queue.all();
    queue.enqueue(op('c'));
    queue.drop(envoyees);
    expect(queue.all().map((o) => o.opId)).toStrictEqual(['c']);
    expect(queue.size).toBe(1);
  });

  it('partage la file avec un autre onglet : elle est relue a chaque acces', async () => {
    const queue = await file();
    queue.enqueue(op('a'));
    // Un autre onglet de la meme origine ecrit dans le meme stockage.
    localStorage.setItem('dojo.queue.v1', JSON.stringify([op('a'), op('b')]));
    expect(queue.all().map((o) => o.opId)).toStrictEqual(['a', 'b']);
  });

  it("continue en memoire quand le stockage refuse d'ecrire, puis y revient", async () => {
    const queue = await file();
    queue.enqueue(op('a'));
    const ecrire = vi.spyOn(localStorage, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    queue.enqueue(op('b'));
    // Rien n'est perdu : l'envoi suivant trouvera les deux operations.
    expect(queue.all().map((o) => o.opId)).toStrictEqual(['a', 'b']);
    ecrire.mockRestore();
    queue.enqueue(op('c'));
    expect(lireOps().map((o) => o.opId)).toStrictEqual(['a', 'b', 'c']);
  });

  it('ignore un stockage illisible plutot que de bloquer la seance', async () => {
    localStorage.setItem('dojo.queue.v1', '{casse');
    const queue = await file();
    expect(queue.all()).toStrictEqual([]);
    queue.enqueue(op('a'));
    expect(queue.size).toBe(1);
  });

  it('met de cote une operation refusee, et ne fait rien pour une inconnue', async () => {
    const queue = await file();
    queue.enqueue(op('a'));
    queue.enqueue(op('b'));
    expect(queue.reject('b')?.opId).toBe('b');
    expect(queue.reject('z')).toBeNull();
    expect(queue.all().map((o) => o.opId)).toStrictEqual(['a']);
    expect(queue.rejected().map((o) => o.opId)).toStrictEqual(['b']);
  });
});

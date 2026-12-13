/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Op } from '../../../src/types';
import { applyBatch } from '../../../shared/ops.mjs';
import { etat, seanceEnCours, serie } from '../../support/fabrique';

/**
 * La synchronisation, avec un `fetch` simule et des horloges factices : ce que
 * l'integration ne peut pas attendre — le recul exponentiel jusqu'a 30 s, la
 * balise de fin de page, le garde contre deux envois a la fois.
 */
const op = (id: string): Op => ({ opId: id, type: 'log.remove', payload: { logId: 'x' } });
const reponse = (body: unknown, ok = true) => ({
  ok,
  status: ok ? 200 : 500,
  json: async () => body,
});

/** Un faux serveur qui rend `corps[url]`, ou un objet vide pour les autres routes. */
const serveurFactice = (corps: Record<string, unknown>) => async (url: string) =>
  reponse(Object.hasOwn(corps, url) ? corps[url] : {});

async function charger() {
  vi.resetModules();
  const state = await import('../../../src/store/state');
  const sync = await import('../../../src/store/sync');
  const { queue } = await import('../../../src/store/queue');
  return { ...state, ...sync, queue };
}

describe('flush et pull', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('envoie la file en une salve, la vide, et repasse en idle', async () => {
    const fetch = vi.fn(async () => reponse({ rev: 1, applied: 2 }));
    vi.stubGlobal('fetch', fetch);
    const { flush, queue, getSnapshot } = await charger();
    queue.enqueue(op('a'));
    queue.enqueue(op('b'));
    expect(await flush()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/ops');
    expect(JSON.parse(init.body as string).map((o: Op) => o.opId)).toStrictEqual(['a', 'b']);
    expect(queue.size).toBe(0);
    expect(getSnapshot().status).toBe('idle');
    // Rien a envoyer : idle sans requete.
    expect(await flush()).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("ne lance pas deux envois a la fois, et renvoie ce qui s'est ajoute pendant l'envoi", async () => {
    let liberer: (v: unknown) => void = () => {};
    const fetch = vi
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise((r) => {
            liberer = r;
          }),
      )
      .mockResolvedValue(reponse({}));
    vi.stubGlobal('fetch', fetch);
    const { flush, queue, getSnapshot } = await charger();
    queue.enqueue(op('a'));
    const premier = flush();
    expect(getSnapshot().status).toBe('syncing');
    expect(await flush()).toBe(false); // Garde : un envoi est en cours
    queue.enqueue(op('b'));
    liberer(reponse({}));
    expect(await premier).toBe(true);
    await vi.runAllTimersAsync();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(queue.size).toBe(0);
  });

  it('recule de 2 s a 30 s tant que le serveur ne repond pas, puis repart', async () => {
    const fetch = vi.fn(async (_url: string) => reponse({}, false));
    vi.stubGlobal('fetch', fetch);
    const { flush, queue, getSnapshot } = await charger();
    queue.enqueue(op('a'));
    expect(await flush()).toBe(false);
    expect(getSnapshot().status).toBe('offline');
    expect(getSnapshot().pending).toBe(1);
    // 2 s, 4 s, 8 s, 16 s, 30 s, 30 s...
    for (const delai of [2000, 4000, 8000, 16_000, 30_000, 30_000]) {
      const avant = fetch.mock.calls.length;
      await vi.advanceTimersByTimeAsync(delai - 1);
      expect(fetch).toHaveBeenCalledTimes(avant);
      await vi.advanceTimersByTimeAsync(1);
      expect(fetch).toHaveBeenCalledTimes(avant + 1);
    }
    fetch.mockImplementation(async () => reponse({}));
    await vi.advanceTimersByTimeAsync(30_000);
    expect(queue.size).toBe(0);
    expect(getSnapshot().status).toBe('idle');
  });

  it("pull rejoue la file locale par-dessus l'etat serveur", async () => {
    const serveur = etat();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(serveur)),
    );
    const { pull, queue, getSnapshot } = await charger();
    queue.enqueue({
      opId: 'z',
      type: 'exercise.upsert',
      payload: { exercise: { id: 'dips', name: 'Dips' } },
    });
    expect(await pull()).toBe(true);
    expect(getSnapshot().loaded).toBe(true);
    expect(getSnapshot().status).toBe('syncing');
    expect(getSnapshot().state.exercises.some((e) => e.id === 'dips')).toBe(true);
    expect(serveur.exercises.some((e) => e.id === 'dips')).toBe(true); // Applique en place
  });

  it("pose les muscles des exercices qu'un serveur pas encore mis a jour n'envoie pas", async () => {
    // Un serveur d'avant les muscles : ses exercices portent encore une famille de mouvements.
    const serveur = {
      ...etat(),
      exercises: [
        { id: 'barbell-bench-press', name: 'Barbell Bench Press', family: 'horizontal-push' },
        { id: 'machine-inconnue', name: 'Machine inconnue', family: 'quads' },
        // Un serveur d'avant les muscles fins : un seul muscle, et des noms d'avant.
        { id: 'curl-perso', name: 'Curl perso', muscle: 'biceps', secondary: ['epaules'] },
        // Un serveur a jour : ses muscles l'emportent sur la table.
        { id: 'squat-barre', name: 'Squat barre', primary: ['dorsaux'] },
      ],
    };
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(serveur)),
    );
    const { pull, getSnapshot } = await charger();
    expect(await pull()).toBe(true);
    expect(getSnapshot().state.exercises).toStrictEqual([
      {
        id: 'barbell-bench-press',
        name: 'Barbell Bench Press',
        primary: ['pecs'],
        secondary: ['triceps', 'deltoide-anterieur'],
      },
      {
        id: 'machine-inconnue',
        name: 'Machine inconnue',
        primary: ['quadriceps'],
        secondary: [],
      },
      {
        id: 'curl-perso',
        name: 'Curl perso',
        primary: ['biceps'],
        secondary: ['deltoide-lateral'],
      },
      { id: 'squat-barre', name: 'Squat barre', primary: ['dorsaux'] },
    ]);
  });

  it("prete le parc de machines a un serveur d'avant les machines, et garde celui du serveur", async () => {
    const { gyms: _gyms, machines: _machines, ...ancien } = etat();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(ancien)),
    );
    const { pull, getSnapshot } = await charger();
    expect(await pull()).toBe(true);
    expect(getSnapshot().state.gyms.map((g) => g.id)).toStrictEqual(['basic-fit']);
    expect(getSnapshot().state.machines.length).toBeGreaterThan(50);

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse({ ...etat(), gyms: [], machines: [] })),
    );
    expect(await pull()).toBe(true);
    expect(getSnapshot().state.machines).toStrictEqual([]);
  });

  it('pull ne duplique pas une série reçue par le serveur avant une coupure', async () => {
    const serveur = etat({ logs: [seanceEnCours({ plan: [] })] });
    const action: Op = {
      opId: 'serie-recue',
      type: 'set.log',
      payload: {
        userId: 'u-1',
        entry: serie('squat-barre', 1, 60, 8),
        cursor: { planIndex: 0, setIndex: 2 },
      },
    };
    applyBatch(serveur, [action]);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(structuredClone(serveur))),
    );
    const { pull, queue, getView, getState, setCurrentUser } = await charger();
    setCurrentUser('u-1');
    queue.enqueue(action);
    expect(await pull()).toBe(true);
    expect(getView().liveSession?.entries).toHaveLength(1);
    expect(getView().logs).toStrictEqual([]);
    expect(getState().logs).toHaveLength(1);
    expect(getState().rev).toBe(1);
    expect(queue.size).toBe(1); // Seul l'accusé de POST permet de retirer l'opération.
  });

  it("met de cote l'operation refusee (422), renvoie aussitot les autres, puis relit l'etat", async () => {
    const serveur = etat();
    const fetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 422,
        json: async () => ({ error: 'operation boum refusee', opId: 'b' }),
      })
      .mockResolvedValueOnce(reponse({ rev: 2, applied: 2 }))
      .mockResolvedValue(reponse(serveur));
    vi.stubGlobal('fetch', fetch);
    const erreur = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { flush, queue, getSnapshot } = await charger();
    queue.enqueue(op('a'));
    queue.enqueue(op('b'));
    queue.enqueue(op('c'));
    expect(await flush()).toBe(true);
    await vi.runAllTimersAsync();
    // Le second envoi part sans l'intrus, qui reste sur l'appareil, a part.
    const corps = (appel: number) =>
      (JSON.parse((fetch.mock.calls[appel][1] as RequestInit).body as string) as Op[]).map(
        (o) => o.opId,
      );
    expect(corps(0)).toStrictEqual(['a', 'b', 'c']);
    expect(corps(1)).toStrictEqual(['a', 'c']);
    expect(fetch.mock.calls[2][0]).toBe('/api/state');
    expect(queue.size).toBe(0);
    expect(queue.rejected().map((o) => o.opId)).toStrictEqual(['b']);
    expect(getSnapshot().status).toBe('idle');
    expect(erreur).toHaveBeenCalledWith(expect.stringContaining('mise de cote : b'));
    erreur.mockRestore();
  });

  it('traite un 422 sans operation identifiable comme un echec a reessayer', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 422, json: async () => ({}) })),
    );
    const { flush, queue, getSnapshot } = await charger();
    queue.enqueue(op('a'));
    expect(await flush()).toBe(false);
    expect(queue.size).toBe(1);
    expect(queue.rejected()).toStrictEqual([]);
    expect(getSnapshot().status).toBe('offline');
  });

  it("pull garde une serie confirmee pendant que l'etat, plus ancien, etait en route", async () => {
    // GET part avant que le serveur recoive la salve ; la salve est confirmee et retiree
    // de la file avant que la reponse de GET n'arrive. La serie ne doit pas disparaitre.
    const serveur = etat();
    const action: Op = {
      opId: 'en-vol',
      type: 'exercise.upsert',
      payload: { exercise: { id: 'dips', name: 'Dips' } },
    };
    let repondre: (v: unknown) => void = () => {};
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise((r) => {
            repondre = r;
          }),
      ),
    );
    const { pull, queue, getState } = await charger();
    queue.enqueue(action);
    const lecture = pull();
    queue.drop([action]);
    repondre(reponse(structuredClone(serveur)));
    expect(await lecture).toBe(true);
    expect(getState().exercises.some((e) => e.id === 'dips')).toBe(true);
  });

  it("traite un 422 dont l'identifiant n'est pas une chaine comme un echec a reessayer", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 422, json: async () => ({ opId: 42 }) })),
    );
    const { flush, queue } = await charger();
    queue.enqueue(op('a'));
    expect(await flush()).toBe(false);
    expect(queue.rejected()).toStrictEqual([]);
  });

  it('pull signale une erreur inattendue pendant le rejeu au lieu de l’avaler', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(etat())),
    );
    const { pull, queue, getSnapshot } = await charger();
    // Une operation mal formee dont le handler leve hors de l'application elle-meme.
    queue.enqueue({ opId: 'x', type: 'log.remove', payload: { logId: 'l' } });
    const ops = await import('../../../shared/ops.mjs');
    const espion = vi.spyOn(ops, 'applyBatch').mockImplementation(() => {
      throw new TypeError('panne');
    });
    expect(await pull()).toBe(false);
    expect(getSnapshot().status).toBe('offline');
    espion.mockRestore();
  });

  it('pull ecarte une operation locale qui ne s’applique plus, sans perdre la vue', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse(etat())),
    );
    const { pull, queue, getState } = await charger();
    queue.enqueue({ opId: 'x', type: 'boum' } as unknown as Op);
    queue.enqueue({
      opId: 'y',
      type: 'exercise.upsert',
      payload: { exercise: { id: 'dips', name: 'Dips' } },
    });
    expect(await pull()).toBe(true);
    expect(getState().exercises.some((e) => e.id === 'dips')).toBe(true);
    expect(getState().appliedOps).toStrictEqual(['y']);
  });

  it('pull signale un serveur muet ou en erreur', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse({}, false)),
    );
    const { pull, getSnapshot } = await charger();
    expect(await pull()).toBe(false);
    expect(getSnapshot().status).toBe('offline');
    expect(getSnapshot().loaded).toBe(false);
  });

  it('boot pousse puis tire ; sans serveur, il ouvre quand meme et reessaie tout', async () => {
    const fetch = vi.fn<() => Promise<unknown>>(() => Promise.reject(new Error('reseau')));
    vi.stubGlobal('fetch', fetch);
    const { boot, getSnapshot } = await charger();
    await boot();
    expect(getSnapshot().loaded).toBe(true);
    expect(getSnapshot().status).toBe('offline');
    fetch.mockImplementation(async () => reponse(etat()));
    await vi.advanceTimersByTimeAsync(2000);
    await vi.runOnlyPendingTimersAsync();
    expect(getSnapshot().status).toBe('idle');
    expect(getSnapshot().users).toHaveLength(1);
  });
});

describe('le demon', () => {
  let stop: (() => void) | undefined;
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    stop?.();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('regroupe une rafale de mutations en un seul envoi', async () => {
    const fetch = vi.fn(async () => reponse({}));
    vi.stubGlobal('fetch', fetch);
    const { startSyncDaemon, dispatch, queue } = await charger();
    stop = startSyncDaemon();
    dispatch('log.remove', { logId: 'a' });
    dispatch('log.remove', { logId: 'b' });
    expect(queue.size).toBe(2);
    await vi.advanceTimersByTimeAsync(249);
    expect(fetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(queue.size).toBe(0);
  });

  it("au reveil, envoie la file puis relit l'etat ; onglet cache, rien", async () => {
    const fetch = vi.fn(serveurFactice({ '/api/state': etat() }));
    vi.stubGlobal('fetch', fetch);
    const { startSyncDaemon, queue } = await charger();
    stop = startSyncDaemon();
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(fetch).not.toHaveBeenCalled();

    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    window.dispatchEvent(new Event('online'));
    await vi.runAllTimersAsync();
    expect(fetch.mock.calls.map((c) => c[0])).toStrictEqual(['/api/state']);

    queue.enqueue(op('a'));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.runAllTimersAsync();
    expect(fetch.mock.calls.map((c) => c[0])).toStrictEqual([
      '/api/state',
      '/api/ops',
      '/api/state',
    ]);

    // Debranche, le demon ne repond plus a rien.
    stop?.();
    window.dispatchEvent(new Event('online'));
    await vi.runAllTimersAsync();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("au reveil, ne relit pas l'etat tant que la file n'est pas partie", async () => {
    // Le serveur refuse l'envoi : relire son etat maintenant afficherait une vue sans la file.
    const fetch = vi.fn(async (_url: string) => reponse({}, false));
    vi.stubGlobal('fetch', fetch);
    const { startSyncDaemon, queue } = await charger();
    stop = startSyncDaemon();
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
    queue.enqueue(op('a'));
    document.dispatchEvent(new Event('visibilitychange'));
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch.mock.calls.map((c) => c[0])).toStrictEqual(['/api/ops']);
    expect(queue.size).toBe(1);
    stop?.();
  });

  it("depose la file en balise quand la page se cache, s'il y a de quoi", async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => reponse({})),
    );
    const sendBeacon = vi.fn(() => true);
    Object.defineProperty(navigator, 'sendBeacon', { configurable: true, value: sendBeacon });
    const { startSyncDaemon, queue } = await charger();
    stop = startSyncDaemon();
    window.dispatchEvent(new Event('pagehide'));
    expect(sendBeacon).not.toHaveBeenCalled();
    queue.enqueue(op('a'));
    window.dispatchEvent(new Event('pagehide'));
    expect(sendBeacon).toHaveBeenCalledTimes(1);
    const [url, blob] = sendBeacon.mock.calls[0] as unknown as [string, Blob];
    expect(url).toBe('/api/ops');
    expect(blob.type).toBe('application/json');
    delete (navigator as unknown as { sendBeacon?: unknown }).sendBeacon;
  });
});

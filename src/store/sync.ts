/**
 * Synchronisation avec le serveur.
 *
 * L'application n'attend jamais le reseau : les operations partent en arriere-plan
 * et sont rejouees tant qu'elles n'ont pas ete confirmees. Si le VPN tombe en
 * pleine seance, les series continuent de s'enregistrer et remontent au retour.
 *
 * Une reponse 200 vaut accuse d'ecriture (le serveur ecrit avant de repondre) : c'est
 * seulement alors que la file oublie la salve. Une operation que le serveur refuse
 * (422) est mise de cote pour ne pas bloquer les suivantes, puis l'etat est relu.
 */
import { GYMS, MACHINES } from '../../shared/machines.mjs';
import { withExerciseMuscles } from '../../shared/muscles.mjs';
import { RejectedOpError, applyBatch } from '../../shared/ops.mjs';
import type { AppState, Op } from '../types';
import { queue } from './queue';
import { getState, setFlushScheduler, setState, setStatus } from './state';

const RETRY_MIN = 2000;
const RETRY_MAX = 30_000;
/** Regroupe une rafale de mutations : valider quatre series d'affilee ne fait qu'un envoi. */
const DEBOUNCE_MS = 250;

let retryDelay = RETRY_MIN;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let flushing = false;

async function fetchState(): Promise<AppState> {
  const res = await fetch('/api/state', { cache: 'no-store' });
  if (!res.ok) throw new Error(`GET /api/state : ${res.status}`);
  // Le serveur rend son etat tel qu'il l'ecrit : la forme d'`AppState`, migree au chargement.
  // Un serveur d'avant les machines n'a ni `gyms` ni `machines` : voir plus bas.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
  const state = (await res.json()) as Omit<AppState, 'gyms' | 'machines'> &
    Partial<Pick<AppState, 'gyms' | 'machines'>>;
  // Un serveur pas encore mis a jour (l'interface de dev branchee sur la prod) envoie des
  // exercices sans muscles : tous les compteurs resteraient a zero. Le client les complete
  // par la meme table que la migration du serveur, sans rien ecrire ni rien envoyer. Il lui
  // prete de meme le parc de machines connu, pour que le choix d'un exercice reste possible.
  return {
    ...state,
    gyms: state.gyms ?? GYMS,
    machines: state.machines ?? MACHINES,
    exercises: state.exercises.map((exercise) => withExerciseMuscles(exercise)),
  };
}

function scheduleRetry(task: () => Promise<unknown> = flush) {
  clearTimeout(retryTimer);
  retryTimer = setTimeout(() => {
    void task();
  }, retryDelay);
  retryDelay = Math.min(retryDelay * 2, RETRY_MAX);
}

/** L'identifiant de l'operation refusee, lu dans une reponse 422. */
async function refusedOpId(res: Response): Promise<string | null> {
  try {
    const body: unknown = await res.json();
    if (typeof body !== 'object' || body === null || !('opId' in body)) return null;
    return typeof body.opId === 'string' ? body.opId : null;
  } catch {
    return null;
  }
}

/** Envoie la file en une salve. Le serveur ignore les operations deja appliquees. */
export async function flush(): Promise<boolean> {
  if (flushing) return false;
  const ops = queue.all();
  if (ops.length === 0) {
    setStatus('idle', 0);
    return true;
  }
  flushing = true;
  setStatus('syncing', ops.length);
  let rejected = false;
  try {
    const res = await fetch('/api/ops', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(ops),
    });
    const opId = res.status === 422 ? await refusedOpId(res) : null;
    if (opId && queue.reject(opId)) {
      // Rien de la salve n'a ete applique : le reste repart aussitot, sans l'intrus.
      console.error(`[dojo] operation refusee par le serveur, mise de cote : ${opId}`);
      rejected = true;
    } else {
      if (!res.ok) throw new Error(`POST /api/ops : ${res.status}`);
      queue.drop(ops);
    }
    retryDelay = RETRY_MIN;
    setStatus(queue.size > 0 ? 'syncing' : 'idle');
  } catch {
    setStatus('offline', queue.size);
    scheduleRetry();
    return false;
  } finally {
    flushing = false;
  }
  // Ce qui s'est ajoute pendant l'envoi part aussitot — une fois le garde leve.
  if (queue.size > 0) void flush();
  // L'etat local portait l'effet de l'operation refusee : celui du serveur fait foi.
  if (rejected) void pull();
  return true;
}

/**
 * Rejoue les operations locales par-dessus l'etat serveur. Celles que le serveur a deja
 * recues sont ignorees (`appliedOps`) ; celle qui ne s'applique pas sera refusee au
 * prochain envoi : on l'ecarte ici plutot que de perdre toute la vue.
 */
function replay(server: AppState, ops: Op[]) {
  for (const op of ops) {
    try {
      applyBatch(server, [op]);
    } catch (err) {
      if (!(err instanceof RejectedOpError)) throw err;
    }
  }
}

/** Recharge l'etat serveur, en preservant les operations locales pas encore confirmees. */
export async function pull(): Promise<boolean> {
  // La file d'avant la requete compte aussi : un envoi peut etre confirme — et retire de
  // la file — pendant que la reponse de GET, partie avant lui, est encore en route.
  const before = queue.all();
  try {
    const server = await fetchState();
    const after = queue.all();
    const known = new Set(after.map((op) => op.opId));
    replay(server, [...before.filter((op) => !known.has(op.opId)), ...after]);
    setState(server);
    setStatus(queue.size > 0 ? 'syncing' : 'idle');
    return true;
  } catch {
    setStatus('offline', queue.size);
    return false;
  }
}

/** Demarrage : on pousse d'abord ce qui attend, puis on recupere l'etat de reference. */
export async function boot() {
  await flush();
  const ok = await pull();
  if (!ok) {
    // Serveur injoignable au lancement : on repart au moins avec ce qu'on avait localement,
    // et l'on reessaie le demarrage entier — l'etat de reference n'est pas encore la.
    setState(getState());
    scheduleRetry(boot);
  }
}

/** Retour au premier plan ou du reseau : la file d'abord, puis l'etat de reference. */
function wake() {
  if (document.visibilityState !== 'visible') return;
  retryDelay = RETRY_MIN;
  // L'etat de reference a pu manquer au lancement : on le relit une fois la file passee.
  void refresh();
}

async function refresh() {
  if (queue.size > 0 && !(await flush())) return;
  await pull();
}

/** Dernier envoi opportuniste quand l'onglet passe en arriere-plan. */
function farewell() {
  const ops: Op[] = queue.all();
  if (ops.length > 0 && navigator.sendBeacon) {
    navigator.sendBeacon('/api/ops', new Blob([JSON.stringify(ops)], { type: 'application/json' }));
  }
}

/** Branche les envois sur les mutations et les reveils. Renvoie de quoi tout debrancher. */
export function startSyncDaemon(): () => void {
  let debounce: ReturnType<typeof setTimeout> | undefined;
  setFlushScheduler(() => {
    clearTimeout(debounce);
    debounce = setTimeout(() => void flush(), DEBOUNCE_MS);
  });

  document.addEventListener('visibilitychange', wake);
  window.addEventListener('online', wake);
  window.addEventListener('pagehide', farewell);

  return () => {
    clearTimeout(debounce);
    setFlushScheduler(null);
    document.removeEventListener('visibilitychange', wake);
    window.removeEventListener('online', wake);
    window.removeEventListener('pagehide', farewell);
  };
}

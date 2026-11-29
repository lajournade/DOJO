/**
 * File d'operations en attente d'envoi.
 * Persistee dans localStorage : fermer l'application ou perdre le VPN en pleine
 * seance ne fait rien perdre — la file repart au prochain lancement.
 *
 * Le stockage est relu a chaque acces plutot que garde en memoire : deux onglets de la
 * meme origine partagent ainsi une seule file. Si l'ecriture echoue (quota plein, mode
 * prive), la file continue en memoire pour la session : l'envoi suivant la trouvera.
 */
import type { Op } from '../types';

const KEY = 'dojo.queue.v1';
/** Les operations refusees par le serveur (422), gardees sur l'appareil pour diagnostic. */
const REJECTED_KEY = 'dojo.rejected.v1';

/** La file quand localStorage refuse d'ecrire ; `null` tant qu'il accepte. */
let fallback: Op[] | null = null;

function read(key: string): Op[] {
  try {
    const raw = localStorage.getItem(key);
    // Ecrit par `write` ci-dessous : un texte illisible tombe dans le `catch`.
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- voir ci-dessus
    return raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, ops: Op[]): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(ops));
    return true;
  } catch {
    return false;
  }
}

const pending = (): Op[] => fallback ?? read(KEY);

function save(ops: Op[]) {
  fallback = write(KEY, ops) ? null : ops;
}

export const queue = {
  all: pending,
  /** Ajoute une operation en fin de file. */
  enqueue(op: Op) {
    save([...pending(), op]);
  },
  /** Retire les operations confirmees par le serveur, en preservant celles ajoutees entre-temps. */
  drop(sent: Op[]) {
    const sentIds = new Set(sent.map((o) => o.opId));
    save(pending().filter((o) => !sentIds.has(o.opId)));
  },
  /**
   * Sort de la file une operation que le serveur refuse : la renvoyer bloquerait toutes
   * les suivantes. Elle est conservee a part, sur l'appareil, plutot qu'effacee.
   */
  reject(opId: string): Op | null {
    const ops = pending();
    const refused = ops.find((o) => o.opId === opId) ?? null;
    if (!refused) return null;
    write(REJECTED_KEY, [...read(REJECTED_KEY), refused]);
    save(ops.filter((o) => o.opId !== opId));
    return refused;
  },
  /** Les operations refusees jusqu'ici, de la plus ancienne a la plus recente. */
  rejected: () => read(REJECTED_KEY),
  get size() {
    return pending().length;
  },
};

/** L'en-tete de l'arene : quitter, qui joue, l'etat du reseau, et la liste des exercices de la seance. */
import { HeaderButton } from '../../components/Buttons';
import { confirmAction } from '../../fx/confirm';
import { navigate } from '../../router';
import { abortSession } from '../../store/session';
import type { SyncStatus } from '../../store/state';
import type { LiveSession, User } from '../../types';
import { ABORT_SESSION, CLOSE_RESUME } from './messages';

interface Props {
  live: LiveSession;
  users: User[];
  user: User;
  status: SyncStatus;
  pending: number;
  onMap: () => void;
}

export function ArenaHeader({ live, users, user, status, pending, onMap }: Props) {
  const quit = () => {
    if (confirmAction(live.resumedAt ? CLOSE_RESUME : ABORT_SESSION)) {
      abortSession();
      navigate('/', { replace: true });
    }
  };
  return (
    <header className="pad-top pad-x flex items-center justify-between gap-2">
      <HeaderButton onClick={quit}>← quitter</HeaderButton>
      {/* Qui joue, quand on se relaie sur un meme telephone : le rang, comme sur une borne. */}
      {users.length > 1 && (
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className="fight-text text-p1 text-cyan">{users.indexOf(user) + 1}P</span>
          <span className="label-text truncate text-p2 uppercase text-bone">{user.name}</span>
        </span>
      )}
      <div className="flex items-center gap-2">
        {/* Le reseau peut tomber en pleine seance : on le signale sans jamais interrompre. */}
        {status === 'offline' && (
          <span className="bevel-sm numeric fight-text whitespace-nowrap bg-blood/30 px-1.5 py-0.5 text-p1 text-impact">
            hors ligne {pending}
          </span>
        )}
        {/* La liste des exercices de la seance, et le saut vers un autre quand la machine est
            prise. `exos`, comme le `EXO 1/7` du bandeau : `exercices` ne laissait plus la
            place au nom du joueur a cote du badge hors ligne. */}
        <HeaderButton onClick={onMap}>exos →</HeaderButton>
      </div>
    </header>
  );
}

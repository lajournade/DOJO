/**
 * L'equivalent de l'onglet Suivit 2, en deux lectures :
 *  — Journal : les seances dans l'ordre, dépliables jusqu'au detail des series ;
 *  — Exercice : la progression d'un mouvement dans le temps.
 */
import { confirmAction } from '../fx/confirm';
import { HeaderButton } from '../components/Buttons';
import { MachineTag } from '../components/CatalogTags';
import { machineOf } from '../store/catalog';
import { useMemo, useState } from 'react';
import { abandonedCount } from '../../shared/entries.mjs';
import { latestTodayLog } from '../../shared/journal.mjs';
import { resumeSession } from '../store/session';
import { ExerciseHistory } from '../components/ExerciseHistory';
import { useHold } from '../fx/hold';
import { navigate } from '../router';
import { formatDate, kg, setValue, sinceLabel, todayIso } from '../format';
import { doneEntries, isTimed, recentLogs, tonnage } from '../store/selectors';
import { dispatch, useStore } from '../store/state';
import type { SessionLog, SetEntry } from '../types';

type Tab = 'journal' | 'exercice';

export function History() {
  const { state } = useStore();
  const [tab, setTab] = useState<Tab>('journal');
  const logs = useMemo(() => recentLogs(state), [state]);

  return (
    <div className="min-h-dvh bg-ink">
      <header className="pad-top pad-x pb-3">
        <HeaderButton onClick={() => navigate('/')}>← dojo</HeaderButton>
        <h1 className="fight-text fight-shadow text-p3 text-bone">historique</h1>

        <div className="mt-3 flex gap-1.5">
          <TabButton active={tab === 'journal'} onClick={() => setTab('journal')}>
            journal
          </TabButton>
          <TabButton active={tab === 'exercice'} onClick={() => setTab('exercice')}>
            par exercice
          </TabButton>
        </div>
      </header>

      <main className="pad-x pad-bottom">
        {tab === 'journal' ? <Journal logs={logs} /> : <ExerciseHistory />}

        <a
          href={`/api/export.csv?user=${encodeURIComponent(state.user.id)}`}
          className="bevel-sm keycap fight-text mt-4 block bg-ink-2 py-4 text-center text-p2 text-ash"
        >
          exporter en csv
        </a>
      </main>
    </div>
  );
}

function Journal({ logs }: { logs: SessionLog[] }) {
  const { state } = useStore();
  const latest = latestTodayLog(logs, state.user.id, todayIso());
  const [open, setOpen] = useState<string | null>(logs[0]?.id ?? null);

  if (logs.length === 0) {
    return <p className="py-8 text-center text-p2 text-ash">Aucune séance enregistrée.</p>;
  }

  return (
    <div className="grid gap-2">
      {logs.map((log) => (
        <LogCard
          key={log.id}
          log={log}
          resumable={latest?.id === log.id && Boolean(log.plan?.length)}
          busy={Boolean(state.liveSession)}
          expanded={open === log.id}
          onToggle={() => setOpen(open === log.id ? null : log.id)}
        />
      ))}
      <p className="pt-1 text-center text-p2 text-ash/70">
        appui long sur une séance pour la supprimer
      </p>
    </div>
  );
}

/**
 * Une seance du journal. L'appui maintenu propose de la supprimer : une jauge se
 * remplit sous le doigt, relacher avant la fin annule. Le pouce n'efface donc rien
 * par megarde, et aucune croix ne vient encombrer la carte.
 */
function LogCard({
  log,
  expanded,
  resumable,
  busy,
  onToggle,
}: {
  log: SessionLog;
  expanded: boolean;
  resumable: boolean;
  busy: boolean;
  onToggle: () => void;
}) {
  const hold = useHold(() => {
    if (confirmAction(`Supprimer la séance ${log.programCode} du ${formatDate(log.date)} ?`)) {
      dispatch('log.remove', { logId: log.id });
    }
  });
  const entries = doneEntries(log.entries);

  return (
    <section className="bevel-sm bg-ink-2">
      <div className="relative overflow-hidden">
        <button
          type="button"
          onClick={() => {
            if (!hold.consumed()) onToggle();
          }}
          {...hold.props}
          className="flex w-full touch-manipulation select-none items-center justify-between gap-3
                     p-3 text-left [-webkit-touch-callout:none]"
        >
          <div className="min-w-0">
            <p className="fight-text text-p2 text-impact">{log.programCode}</p>
            <p className="text-p2 text-ash">
              {formatDate(log.date)} · {sinceLabel(log.date)}
            </p>
          </div>
          <div className="shrink-0 whitespace-nowrap text-right">
            <p className="numeric fight-text text-p2 text-bone">
              {kg(Math.round(tonnage(entries)))}
            </p>
            <p className="text-p2 text-ash">{entries.length} séries</p>
            {abandonedCount(log.entries) > 0 && (
              <p className="text-p2 text-ash">
                {abandonedCount(log.entries)} exercice(s) abandonné(s)
              </p>
            )}
          </div>
        </button>

        {/* La jauge d'appui : pleine, la suppression est proposee. */}
        <div aria-hidden {...hold.gauge} />
      </div>

      {resumable && (
        <div className="px-3 pb-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (resumeSession(log.id)) navigate('/arena');
            }}
            className="bevel-sm keycap label-text w-full bg-blood py-3 text-p2 text-bone disabled:opacity-50"
          >
            Reprendre la séance
          </button>
          {busy && <p className="mt-2 text-p2 text-ash">Une séance est déjà en cours.</p>}
        </div>
      )}
      {expanded && <LogDetail entries={log.entries} />}
    </section>
  );
}

/** Une suite de series consecutives du meme exercice ; `start` la situe dans le journal. */
interface SetGroup {
  start: number;
  exerciseId: string;
  name: string;
  sets: Array<{ position: number; entry: SetEntry }>;
}

/** Le detail d'une seance, regroupe par exercice — la lecture de l'onglet d'origine. */
function LogDetail({ entries }: { entries: SetEntry[] }) {
  const { state } = useStore();
  const groups: SetGroup[] = [];
  for (const [position, entry] of entries.entries()) {
    const last = groups.at(-1);
    // Par exercice et non par nom : deux « Curl biceps » sur deux machines restent a part.
    if (last?.exerciseId === entry.exerciseId) last.sets.push({ position, entry });
    else {
      const { exerciseId, exerciseName: name } = entry;
      groups.push({ start: position, exerciseId, name, sets: [{ position, entry }] });
    }
  }

  return (
    <div className="border-t-2 border-line p-3 pt-2">
      {groups.map((group) => (
        <div key={group.start} className="mb-3 last:mb-0">
          <p className="flex flex-wrap items-center gap-x-2 text-p2 font-bold uppercase text-bone">
            {group.name}
            <MachineTag machine={machineOf(state, group.exerciseId)} />
          </p>
          <table className="mt-1 w-full border-collapse">
            <thead>
              <tr className="label-text text-p2 text-ash">
                <th className="w-10 py-1 text-left">sér.</th>
                <th className="py-1 text-right">valeur</th>
                <th className="py-1 text-right">charge</th>
                <th className="w-14 py-1 pl-2 text-right">rir</th>
              </tr>
            </thead>
            <tbody className="numeric text-p2">
              {group.sets.map(({ position, entry }) => (
                <tr key={position} className="border-t border-line/60">
                  <td className="py-1 text-ash">{entry.setIndex}</td>
                  <td className="py-1 text-right text-bone">
                    {setValue(entry, isTimed(state.exercises, entry.exerciseId))}
                  </td>
                  <td className="py-1 text-right text-bone">
                    {entry.weight === null ? '—' : kg(entry.weight)}
                  </td>
                  <td className="py-1 pl-2 text-right text-impact">{entry.rir ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`bevel-sm keycap fight-text flex-1 py-2.5 text-p1 tracking-[0.15em] ${
        active ? 'bg-blood text-bone' : 'bg-ink-2 text-ash'
      }`}
    >
      {children}
    </button>
  );
}

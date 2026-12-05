/**
 * La bibliotheque de programmes, et leurs editeurs.
 *
 * Trois niveaux, du general au particulier : les programmes ranges par famille,
 * un programme et ses seances, une seance et ses exercices. Ecran volontairement
 * sobre — on l'ouvre quelques fois par mois, pas pendant l'effort. L'edition se
 * fait sur un brouillon, enregistre explicitement.
 *
 * La bibliotheque est commune a tous les joueurs ; le programme en cours, non. On y
 * arrive depuis le profil (`changer`), et l'on y revient : c'est la que le joueur
 * regle ce qui le concerne, la bibliotheque n'en est que le catalogue.
 */
import { activeProgram, exerciseName } from '../store/selectors';
import { blankProgram, duplicateProgram, findExercise, nextCode } from '../store/programs';
import { navigate } from '../router';
import { dispatch, useStore } from '../store/state';
import { useExerciseNames } from '../store/useExerciseNames';
import { useState } from 'react';
import type { Program as ProgramType, ProgramSession } from '../types';
import { Frame } from './program/fields';
import { Library } from './program/Library';
import { ProgramEditor } from './program/ProgramEditor';
import { SessionEditor } from './program/SessionEditor';

/**
 * Le programme en cours d'un joueur : un choix personnel, la bibliotheque restant commune.
 * Le choix fait, on retourne au profil d'ou l'on venait le changer.
 */
function choose(userId: string, programId: string) {
  dispatch('user.upsert', { user: { id: userId, activeProgramId: programId } });
  navigate('/profile');
}

/** La bibliotheque est partagee : l'editeur envoie toujours le programme entier. */
function saveProgram(next: ProgramType) {
  dispatch('program.save', { program: next });
}

export function Program() {
  const { state } = useStore();
  const [programId, setProgramId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const catalogNames = useExerciseNames(state.exercises);

  const program = state.programs.find((p) => p.id === programId) ?? null;
  const session = program?.sessions.find((s) => s.id === sessionId) ?? null;

  if (program && session) {
    const saveSession = (next: ProgramSession) => {
      const sessions = program.sessions.some((s) => s.id === next.id)
        ? program.sessions.map((s) => (s.id === next.id ? next : s))
        : [...program.sessions, next];
      saveProgram({ ...program, sessions });
    };

    return (
      <Frame onBack={() => setSessionId(null)} back={program.name} title={`séance ${session.code}`}>
        <SessionEditor
          // Remonte l'editeur — brouillon, noms et mesures ensemble — seulement si la seance
          // a change ailleurs (dernier arrive gagnant). Un simple rechargement de l'etat,
          // au retour dans l'application, recree les objets sans rien changer : le
          // brouillon en cours doit y survivre.
          key={JSON.stringify(session)}
          session={session}
          goal={program.goal}
          names={catalogNames}
          resolveName={(id) => exerciseName(state, id)}
          resolveTracking={(id) => state.exercises.find((e) => e.id === id)?.tracking ?? 'reps'}
          resolveTrackingName={(name) => findExercise(state.exercises, name)?.tracking ?? 'reps'}
          onSave={(next, names, tracking) => {
            // Les exercices inedits entrent au catalogue en meme temps que la seance.
            for (const [id, name] of Object.entries(names)) {
              if (!state.exercises.some((e) => e.id === id)) {
                dispatch('exercise.upsert', {
                  exercise: { id, name, tracking: tracking[id] ?? 'reps' },
                });
              }
            }
            for (const [id, type] of Object.entries(tracking)) {
              if (state.exercises.some((e) => e.id === id && e.tracking !== type)) {
                dispatch('exercise.upsert', { exercise: { id, tracking: type } });
              }
            }
            saveSession(next);
            setSessionId(null);
          }}
          onDelete={() => {
            saveProgram({
              ...program,
              sessions: program.sessions.filter((s) => s.id !== session.id),
            });
            setSessionId(null);
          }}
        />
      </Frame>
    );
  }

  if (program) {
    return (
      <Frame onBack={() => setProgramId(null)} back="programmes" title={program.name}>
        <ProgramEditor
          key={program.id}
          program={program}
          current={program.id === state.user.activeProgramId}
          onSave={saveProgram}
          onChoose={() => choose(state.user.id, program.id)}
          onDuplicate={() => {
            const copy = duplicateProgram(program, nextCode(state.programs));
            saveProgram(copy);
            setProgramId(copy.id);
          }}
          onOpenSession={setSessionId}
        />
      </Frame>
    );
  }

  return (
    <Frame onBack={() => navigate('/profile')} back="profil" title="programmes">
      <Library
        programs={state.programs}
        activeId={activeProgram(state)?.id ?? null}
        onOpen={setProgramId}
        onChoose={(id) => choose(state.user.id, id)}
        onCreate={(goal) => {
          const created = blankProgram(goal, nextCode(state.programs));
          saveProgram(created);
          setProgramId(created.id);
        }}
      />
    </Frame>
  );
}

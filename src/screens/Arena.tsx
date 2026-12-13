/**
 * L'ecran de seance : une serie, deux compteurs, une jauge qui valide en disant le RIR.
 * Tout le reste (bandeau, chrono, combo, combattants) est du retour d'information.
 * Les morceaux de l'ecran vivent dans `arena/` ; ici, l'etat du combat et ses gestes.
 */
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { isAbandoned } from '../../shared/entries.mjs';
import { MainAction } from '../components/Buttons';
import { RirGauge } from '../components/RirGauge';
import { MuscleProgress } from '../components/MuscleProgress';
import { ImpactFx } from '../components/ImpactFx';
import type { Hit } from '../components/ImpactFx';
import { ExercisePicker } from '../components/ExercisePicker';
import type { ExercisePickerProps } from '../components/ExercisePicker';
import { SessionMap } from '../components/SessionMap';
import { sfx } from '../fx/audio';
import { comboLabel } from '../fx/combo';
import { useElapsed } from '../fx/elapsed';
import { useFrame } from '../fx/frame';
import { useShake } from '../fx/shake';
import { keepAwake, rearmOnVisible, releaseAwake } from '../fx/wakelock';
import { navigate } from '../router';
import { deloadWeight, plateau } from '../store/progression';
import type { Advice, Plateau as Stall } from '../store/progression';
import { bestWeight } from '../store/selectors';
import { addVolumes, volumeOf, weekVolumeBefore } from '../store/volume';
import type { Volume } from '../store/volume';
import {
  appendStep,
  finishSession,
  isFinished,
  jumpTo,
  logSet,
  moveTo,
  nextCursor,
  replaceStep,
  suggestion,
  undoLastSet,
} from '../store/session';
import { useStore } from '../store/state';
import { ArenaHeader } from './arena/ArenaHeader';
import { CombatBanner } from './arena/CombatBanner';
import { Counters } from './arena/Counters';
import { ExerciseHistoryOverlay } from './arena/ExerciseHistoryOverlay';
import { actionLabel, combatFigures, strikeOf } from './arena/figures';
import { FreeIdle } from './arena/FreeIdle';
import { ResumeEnd } from './arena/ResumeEnd';
import { cursorOf, useScratch, writeScratch } from './arena/scratch';
import { SecondaryActions } from './arena/SecondaryActions';
import { StepCard } from './arena/StepCard';

/** Le catalogue ouvert, et pour quoi faire. */
interface Picker {
  mode: 'replace' | 'add';
  focus?: ExercisePickerProps['focus'];
}

/** Duree du flash et du bond a chaque serie validee. */
const STRIKE_MS = 220;

export function Arena() {
  const { state, loaded, status, pending, users, userId } = useStore();
  const live = state.liveSession;
  const free = live?.mode === 'free';

  const { step, stepKey, cursorKey } = cursorOf(live);
  const { initial, announcedRef, deloadsRef, restoredKeyRef } = useScratch(userId, live, cursorKey);

  const [weight, setWeight] = useState(initial.weight);
  const [reps, setReps] = useState(initial.reps);
  const [advice, setAdvice] = useState<Advice | null>(initial.advice);
  const [banner, setBanner] = useState(initial.banner);
  const [deloaded, setDeloaded] = useState(initial.deloaded);
  const [combo, setCombo] = useState(initial.combo);
  const [hits, setHits] = useState<Hit[]>([]);
  const [flash, setFlash] = useState(0);
  const [striking, setStriking] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  // La liste des exercices de la seance, par-dessus l'arene : pour aller en jouer un autre.
  const [showMap, setShowMap] = useState(false);
  // Monte la vue couteuse de progression uniquement a la demande.
  const [showHistory, setShowHistory] = useState(false);
  // Le catalogue plein ecran, ouvert pour remplacer l'exercice en cours ou en ajouter un ;
  // depuis la barre des muscles, sur les exercices du muscle touche.
  const [picker, setPicker] = useState<Picker | null>(null);
  const { shake, key: shakeKey, props: shakeProps } = useShake();
  const breath = useFrame(2, 2.5);
  // L'arene se redessine a chaque image : le volume de la semaine ne se recalcule qu'au
  // changement du journal ou de la seance. Celle-ci y entre serie apres serie.
  const week = useMemo<Volume>(
    () =>
      live
        ? addVolumes(
            weekVolumeBefore(state.logs, state.exercises, live),
            volumeOf([live], state.exercises),
          )
        : new Map(),
    [state.logs, state.exercises, live],
  );
  // Le chrono de la seance : depuis `startedAt`, donc il survit a un rechargement.
  const elapsed = useElapsed(live?.startedAt ?? null);

  // Ecran allume tant que la seance dure.
  useEffect(() => {
    void keepAwake();
    const stop = rearmOnVisible();
    return () => {
      stop();
      releaseAwake();
    };
  }, []);

  // Cloture de la seance : le journal prend le relais, direction les resultats.
  const ended = useRef(false);
  const end = () => {
    ended.current = true;
    finishSession();
    navigate(live?.entries.length ? '/results' : '/', { replace: true });
  };

  // Pas de seance en cours : rien a faire ici — sauf juste apres une cloture.
  useEffect(() => {
    if (loaded && !live && !ended.current) navigate('/', { replace: true });
  }, [live, loaded]);

  // Les anciennes séances peuvent encore pointer après un zéro déjà enregistré.
  useEffect(() => {
    if (live && step && isAbandoned(live.entries, step)) {
      const cursor = nextCursor(live, 0);
      moveTo(cursor.planIndex, cursor.setIndex);
    }
  }, [live, step]);

  // Derniere serie du dernier exercice validee : le combat est fini.
  useEffect(() => {
    if (live && isFinished(live) && !live.resumedAt && !ended.current) end();
  });

  // Chaque nouvelle serie repart de ce qui a ete fait la derniere fois. Un evenement
  // d'effet, declenche par le seul changement de curseur : il lit l'etat courant sans
  // que chaque rendu — chaque appui sur le compteur — n'ecrase la saisie en cours.
  const startSet = useEffectEvent((key: string) => {
    if (key === restoredKeyRef.current) {
      restoredKeyRef.current = null;
      return;
    }
    if (!live || !step) return;
    const s = suggestion(state, live);
    const cut = deloadsRef.current.get(stepKey);
    setWeight(cut !== undefined && s.weight === cut ? deloadWeight(s.weight) : s.weight);
    setReps(s.reps);
    setShowNotes(false);
    setPicker(null);
    setAdvice(s);
    setDeloaded(cut !== undefined);

    // Le meme palier que ci-dessous, relu ici : `advice` ne sera a jour qu'au rendu suivant.
    const stallAtCursor = !free && s.trend === 'hold' ? plateau(state, step) : null;
    const worthAnnouncing =
      (s.trend !== 'hold' || (stallAtCursor !== null && cut === undefined)) &&
      !announcedRef.current.has(stepKey);
    setBanner(worthAnnouncing);
    if (worthAnnouncing) {
      announcedRef.current.add(stepKey);
      if (s.trend === 'hold') sfx.warn();
      else sfx.powerup();
    }
  });
  useEffect(() => startSet(cursorKey), [cursorKey]);

  const record = useMemo(() => (step ? bestWeight(state, step.exerciseId) : 0), [state, step]);
  // Le dojo propose deja une montee : quoi qu'en dise l'historique, rien n'est bloque.
  const stall = useMemo(
    () => (!free && step && advice?.trend === 'hold' ? plateau(state, step) : null),
    [state, step, advice, free],
  );

  // Le brouillon, tenu a jour a chaque rendu : ce que le joueur suivant laissera intact.
  useEffect(() => {
    if (!live || !userId) return;
    writeScratch(userId, {
      liveId: live.id,
      resumedAt: live.resumedAt,
      cursorKey,
      weight,
      reps,
      combo,
      advice,
      banner,
      deloaded,
      announced: announcedRef.current,
      deloads: deloadsRef.current,
    });
  });

  const hitId = useRef(0);
  const strikeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(strikeTimer.current), []);

  if (!live) return null;
  if (free && !step) {
    return (
      <FreeIdle
        live={live}
        catalog={state}
        week={week}
        frame={breath}
        elapsed={elapsed}
        onEnd={end}
      />
    );
  }
  if (!step && live.resumedAt) {
    return <ResumeEnd live={live} catalog={state} week={week} onEnd={end} />;
  }
  if (!step) return null;

  const figures = combatFigures(live, step, { reps, weight }, advice);

  /**
   * La serie est jouee : le coup porte, puis elle part au journal avec ce qu'il restait en
   * reserve — `null` pour un exercice chronometre, qui ne se mesure pas en repetitions.
   */
  const validate = (rir: number | null) => {
    if (reps === 0) {
      logSet(live, { reps: 0, weight, rir: null });
      return;
    }
    const strike = strikeOf({ timed: figures.timed, reps, weight, record, combo });
    setCombo(strike.combo);
    setFlash((f) => f + 1);
    shake(strike.power);
    sfx.hit(strike.power);
    if (comboLabel(strike.combo) && strike.combo % 3 === 0) sfx.combo(Math.floor(strike.combo / 3));

    // Le combattant encaisse la serie : flash et bond.
    setStriking(true);
    clearTimeout(strikeTimer.current);
    strikeTimer.current = setTimeout(() => setStriking(false), STRIKE_MS);

    hitId.current += 1;
    const hit: Hit = {
      id: hitId.current,
      damage: strike.damage,
      power: strike.power,
      label: strike.label,
    };
    setHits((h) => [...h, hit]);
    setTimeout(() => setHits((h) => h.filter((x) => x.id !== hit.id)), 900);

    logSet(live, { reps, weight, rir });
  };

  /** Decharger : la baisse ne touche que le poids de travail, decide des l'echauffement. */
  const deload = (blocked: Stall) => {
    deloadsRef.current.set(stepKey, blocked.weight);
    setWeight((w) => (w === blocked.weight ? deloadWeight(w) : w));
    setDeloaded(true);
    setBanner(false);
    sfx.select();
  };

  return (
    <div
      key={shakeKey}
      {...shakeProps}
      className={`${shakeProps.className ?? ''} flex h-dvh flex-col overflow-hidden bg-ink`}
    >
      <ImpactFx hits={hits} />

      {showHistory && (
        <ExerciseHistoryOverlay
          exerciseId={step.exerciseId}
          onClose={() => setShowHistory(false)}
        />
      )}

      {showMap && (
        <SessionMap
          live={live}
          catalog={state}
          onClose={() => setShowMap(false)}
          onPick={(i) => {
            jumpTo(live, i);
            setShowMap(false);
            sfx.select();
          }}
          onAdd={() => setPicker({ mode: 'add' })}
        />
      )}

      {picker && (
        <ExercisePicker
          catalog={state}
          title={picker.mode === 'replace' ? 'REMPLACER' : 'AJOUTER'}
          currentId={picker.mode === 'replace' ? step.exerciseId : undefined}
          focus={picker.focus}
          onClose={() => setPicker(null)}
          onPick={(exerciseId) => {
            // Le remplacant herite du compteur tel qu'il est, retouches comprises ; un
            // exercice de plus, on y va : meme depart que le saut.
            if (picker.mode === 'replace') replaceStep(live, exerciseId, { weight, reps });
            else appendStep(live, exerciseId);
            setPicker(null);
            setShowMap(false);
            sfx.select();
          }}
        />
      )}

      <ArenaHeader
        live={live}
        users={users}
        user={state.user}
        status={status}
        pending={pending}
        onMap={() => setShowMap(true)}
      />
      <CombatBanner
        live={live}
        step={step}
        figures={figures}
        breath={breath}
        striking={striking}
        flash={flash}
        elapsed={elapsed}
      />
      <MuscleProgress
        live={live}
        exercises={state.exercises}
        week={week}
        onFocus={(focus) => setPicker({ mode: 'add', focus })}
      />

      {/* Seule cette zone defile : la barre d'action reste sous le pouce. */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-clip pb-3">
        <StepCard
          live={live}
          step={step}
          figures={figures}
          catalog={state}
          record={record}
          stall={stall}
          banner={banner}
          deloaded={deloaded}
          onDeload={deload}
        />
        <Counters
          step={step}
          figures={figures}
          free={free}
          weight={weight}
          reps={reps}
          onWeight={setWeight}
          onReps={setReps}
        />

        <SecondaryActions
          live={live}
          step={step}
          showNotes={showNotes}
          onToggleNotes={() => setShowNotes((v) => !v)}
          onHistory={() => setShowHistory(true)}
          onAddExercise={() => setPicker({ mode: 'add' })}
          onReplace={() => setPicker({ mode: 'replace' })}
          onUndo={() => {
            undoLastSet(live);
            setCombo(0);
          }}
          onEnd={end}
        />
      </div>

      {/* Le geste principal, a portee de pouce, au ras du bas d'ecran. */}
      <div className="pad-x pad-bottom z-30 border-t-2 border-line bg-ink pt-2.5">
        {/* Une serie en repetitions se valide en disant ce qu'il restait ; un abandon ou une
            duree, d'un seul bouton. Une phrase, ou un accent, se lit mieux en Silkscreen. */}
        {reps > 0 && !figures.timed ? (
          <RirGauge
            action={actionLabel(reps, free, figures.finishing)}
            plain={free}
            target={figures.target}
            onStrike={validate}
          />
        ) : (
          <MainAction onClick={() => validate(null)} plain={reps === 0 || free}>
            {actionLabel(reps, free, figures.finishing)}
          </MainAction>
        )}
      </div>
    </div>
  );
}

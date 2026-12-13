/**
 * L'exercice en cours : son titre, la rangee d'etiquettes (sa machine d'abord), et
 * l'annonce du jour — montee ou palier. Rien ici ne se touche, hors l'annonce : les touches
 * (historique, conseil) sont sous les compteurs. La serie en cours se lit dans le bandeau,
 * sur la barre « exercice ».
 */
import { motion } from 'motion/react';
import { Plateau } from '../../components/Plateau';
import { PowerUp } from '../../components/PowerUp';
import { fitLineRef } from '../../fx/fit';
import { kg } from '../../format';
import { STEP_KG, deloadWeight, gainLabel } from '../../store/progression';
import type { Plateau as Stall } from '../../store/progression';
import { machineOf } from '../../store/catalog';
import type { LiveSession, PlanStep, UserView } from '../../types';
import type { CombatFigures } from './figures';
import { Tag } from './Tag';

interface Props {
  live: LiveSession;
  step: PlanStep;
  figures: CombatFigures;
  /** Le catalogue : la machine de l'exercice, qui distingue deux exercices du meme nom. */
  catalog: Pick<UserView, 'exercises' | 'machines'>;
  record: number;
  stall: Stall | null;
  /** L'annonce du jour est a l'ecran (premiere serie de l'exercice). */
  banner: boolean;
  deloaded: boolean;
  onDeload: (stall: Stall) => void;
}

export function StepCard(props: Props) {
  const { step } = props;
  return (
    <motion.section
      key={step.id}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.25 }}
      className="pad-x mt-3"
    >
      {/* Le titre prend toute la largeur, sur une seule ligne. */}
      <FittedTitle key={step.exerciseName} name={step.exerciseName} />

      <StepTags {...props} />

      <Announce {...props} />
    </motion.section>
  );
}

/**
 * La rangee d'etiquettes : machine, superset, record, montee ou palier. La cible de RIR est sur la
 * jauge. Vide (premiere seance, sans superset), elle garde la hauteur d'une etiquette :
 * les compteurs ne sautent pas d'un exercice a l'autre.
 */
function StepTags({ step, figures, catalog, record, stall, banner, deloaded }: Props) {
  const { bump, upcoming } = figures;
  const machine = machineOf(catalog, step.exerciseId);
  return (
    <div className="mt-2 flex min-h-7 flex-wrap items-center gap-1.5">
      {machine && <Tag tone="machine">{machine.name}</Tag>}
      {step.supersetGroup && <Tag tone="impact">superset {step.supersetGroup}</Tag>}
      {upcoming && <Tag>puis {upcoming.exerciseName}</Tag>}
      {record > 0 && <Tag>record {record} kg</Tag>}
      {/* Puis une simple trace sur les series suivantes. */}
      {bump && !banner && (
        <Tag tone="impact">
          {bump.trend === 'shift' ? 'cycle' : 'montée'} {gainLabel(bump)}
        </Tag>
      )}
      {deloaded ? (
        <Tag tone="jade">déchargé −{kg(STEP_KG)}</Tag>
      ) : (
        stall && !banner && <Tag tone="warn">bloqué {stall.sessions} séances</Tag>
      )}
    </div>
  );
}

/** L'annonce du jour, a la premiere serie de l'exercice : la montee, ou le palier. */
function Announce({ figures, stall, banner, deloaded, onDeload }: Props) {
  const { bump } = figures;
  if (!banner) return null;
  // La montee en charge : un moment fort a la premiere serie de l'exercice.
  if (bump) {
    return (
      <div className="mt-2">
        <PowerUp trend={bump.trend} gain={gainLabel(bump)} reason={bump.reason} />
      </div>
    );
  }
  // Le palier, a la meme place : ce qui ne monte plus se dit aussi fort.
  if (!stall || deloaded) return null;
  return (
    <div className="mt-2">
      <Plateau
        sessions={stall.sessions}
        weight={deloadWeight(stall.weight)}
        onDeload={() => onDeload(stall)}
      />
    </div>
  );
}

/**
 * Le nom sur une ligne, a la plus grande taille ou il tient : la hauteur de ligne reste
 * celle du plus grand palier, pour que rien ne bouge en dessous d'un exercice a l'autre.
 * La `key` posee sur le nom le remesure quand il change (remplacement).
 */
function FittedTitle({ name }: { name: string }) {
  return (
    <h1
      ref={fitLineRef}
      className="fight-shadow-fit truncate text-p4 font-bold uppercase leading-10 text-bone"
    >
      {name}
    </h1>
  );
}

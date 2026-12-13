import type { AnyTemplate } from '../types';
import { allFaces, atLeastOne, diceSum, distinctFaces, maxOfDice, reroll } from './dice';
import { gamblersRuin, kHeads, patternTrap, runOfHeads, streaksTrap } from './coins';
import { atLeastOneCard, derangement, firstCard, pairInHand, twoAces, urnAllRed } from './cards';
import {
  addingProbs,
  baseRate,
  bertrandBox,
  birthday,
  boyGirl,
  busWait,
  classSize,
  gamblersFallacy,
  hospital,
  montyIgnorant,
  montyN,
} from './traps';
import { diceDuel, firstPattern } from './traps2';
import { brokenStick, cappedDoubling, explodingDie, productDice, uniformExtremes, walkDuration } from './classics';

export const TEMPLATES: AnyTemplate[] = [
  diceSum,
  atLeastOne,
  maxOfDice,
  reroll,
  allFaces,
  distinctFaces,
  kHeads,
  runOfHeads,
  gamblersRuin,
  atLeastOneCard,
  firstCard,
  pairInHand,
  derangement,
  urnAllRed,
  brokenStick,
  uniformExtremes,
  walkDuration,
  explodingDie,
  cappedDoubling,
  productDice,
  // traps
  patternTrap,
  streaksTrap,
  twoAces,
  montyN,
  montyIgnorant,
  baseRate,
  boyGirl,
  birthday,
  busWait,
  bertrandBox,
  gamblersFallacy,
  hospital,
  classSize,
  addingProbs,
  firstPattern,
  diceDuel,
];

const byId = new Map(TEMPLATES.map((t) => [t.id, t]));

export function getTemplate(id: string): AnyTemplate {
  const t = byId.get(id);
  if (!t) throw new Error(`Unknown template: ${id}`);
  return t;
}

export const GUT_POOL = TEMPLATES.filter((t) => !t.isTrap);
export const TRAP_POOL = TEMPLATES.filter((t) => t.isTrap);

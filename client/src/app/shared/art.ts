import { ShotName } from './scenery';

/** Which photo stands for each kind of training, used wherever a trainer has not uploaded their own picture. */
const PROGRAM: Record<string, ShotName[]> = {
  strength: ['dead', 'rings', 'chalk'], 'muscle-gain': ['cable', 'bar'], 'weight-loss': ['ropes', 'bells'], endurance: ['run', 'ropes'],
  flexibility: ['yoga', 'stretch'], hiit: ['box', 'ropes'], beginner: ['chalk', 'bells'],
};
// No faces here: these stand in for a named coach who has not uploaded a photo yet.
const SPECIALTY: Record<string, ShotName> = {
  strength: 'bar', 'weight-loss': 'bells', bodybuilding: 'rack', cardio: 'bells', yoga: 'yoga',
  crossfit: 'rings', boxing: 'chalk', nutrition: 'food', rehabilitation: 'yoga', calisthenics: 'rings',
};
const POST: Record<string, ShotName> = { training: 'dead', nutrition: 'food', recovery: 'stretch', mindset: 'chalk', news: 'hall' };
const GOAL: Record<string, ShotName> = {
  'lose-weight': 'ropes', 'build-muscle': 'cable', 'get-stronger': 'dead', 'improve-endurance': 'run', 'stay-healthy': 'stretch',
};

/** The same program always gets the same picture; `key` is its id. */
export const programShot = (category: string, key = ''): ShotName => {
  const set = PROGRAM[category] ?? ['chalk'];
  return set[[...key].reduce((sum, c) => sum + c.charCodeAt(0), 0) % set.length];
};
export const trainerShot = (specialties: string[] | undefined): ShotName => SPECIALTY[specialties?.[0] ?? ''] ?? 'chalk';
export const postShot = (category: string): ShotName => POST[category] ?? 'chalk';
export const goalShot = (goal: string): ShotName => GOAL[goal] ?? PROGRAM[goal]?.[0] ?? 'dead';

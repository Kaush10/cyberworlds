import type { AudioDirector } from './contract';

export function createAudioDirector(): AudioDirector {
  return { unlock: async () => {}, setScore: () => {}, setStems: () => {}, update: () => {}, cue: () => {}, setVolume: () => {} };
}

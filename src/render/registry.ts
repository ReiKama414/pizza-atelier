import type { Stage } from './stage';

/** Lets non-canvas UI (share, export) reach the live stage without prop drilling. */
let active: Stage | null = null;
export const setActiveStage = (s: Stage | null): void => {
  active = s;
};
export const getActiveStage = (): Stage | null => active;

/** The five levels a task can get, in the plain words of DIRECTION.md, section 3. */
export const LEVELS = {
  1: "Stays yours",
  2: "Write it with AI",
  3: "Build once, reuse",
  4: "Inside your apps",
  5: "Runs with your OK",
} as const;
export type Level = keyof typeof LEVELS;

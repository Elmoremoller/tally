import type { MapLine } from "./types";

// How her map is ordered and which tasks her offer names. These only read the map, so they live apart from
// free-result.ts: the beginner quiz runs them in the browser, and free-result.ts would bring every recipe and
// card along with them.

/** AI fits fewer than half of her tasks: the map opens with a softer heading and those tasks first. Before Phase 8. */
export const fewHelp = (map: readonly MapLine[]) => map.filter((m) => m.ai).length * 2 < map.length;

/** Her map was read as responsibilities with patterns (Phase 8), not as tasks. */
export const readAsResponsibilities = (map: readonly MapLine[]) => map.some((m) => m.patterns !== undefined);

/** How many parts of her week can run smoother: every row that doesn't stay hers. */
export const smootherCount = (map: readonly MapLine[]) => map.filter((m) => m.ai).length;

/**
 * The map in the order she sees it: her first win task first, since her finished result sits inside its row.
 * When AI fits fewer than half of her tasks, the ones it can help with come next, then the rest; otherwise the
 * order of her tasks.
 */
export function orderMap(map: readonly MapLine[], top: string): MapLine[] {
  const first = map.filter((m) => m.task.toLowerCase() === top.toLowerCase());
  // From Phase 8 her top two come first, the two her offer names, and what stays hers goes last.
  const second = readAsResponsibilities(map) ? secondTask(map, top) : null;
  const rest = map.filter((m) => m.task.toLowerCase() !== top.toLowerCase() && m !== second);
  return fewHelp(map) || second
    ? [...first, ...(second ? [second] : []), ...rest.filter((m) => m.ai), ...rest.filter((m) => !m.ai)]
    : [...first, ...rest];
}

/**
 * The task her offer names after her top task: the one with a recipe at the highest level (Karl, 2026-11-15,
 * after the Phase 7 runs gave a Gmail Builder a level 3 second task over her level 4 one). When two tie on level,
 * one with another recipe than her top task's wins, so she learns two ways of working, not one twice (Karl,
 * 2026-11-15, after a dog groomer got quick replies twice over say it out loud); then the first on her map. With
 * no recipe, the next one AI can help with that needs no private details, then any other AI can help with. A task
 * that waits for her company's OK is never one. Null when there is none.
 */
export function secondTask(map: readonly MapLine[], top: string): MapLine | null {
  const others = map.filter((m) => m.ai && !m.waits && m.task.toLowerCase() !== top.toLowerCase());
  // A row's way of working: its recipe, or from Phase 8 its pattern workflow.
  const way = (m: MapLine | undefined) => m?.recipe ?? m?.workflow ?? null;
  const topWay = way(map.find((m) => m.task.toLowerCase() === top.toLowerCase()));
  const rank = (m: MapLine) => (m.level ?? 0) * 2 + (way(m) !== topWay ? 1 : 0);
  const withRecipe = others.filter((m) => way(m));
  const best = withRecipe.reduce<MapLine | null>((a, m) => (!a || rank(m) > rank(a) ? m : a), null);
  return best ?? others.find((m) => !m.private) ?? others[0] ?? null;
}

/**
 * The tasks her offer names, in order: her first win task, then her second. Only tasks AI can help with, and
 * never one that waits for her company's OK.
 */
export function offerTasks(map: readonly MapLine[], top: string): MapLine[] {
  const first = map.find((m) => m.ai && !m.waits && m.task.toLowerCase() === top.toLowerCase());
  const second = secondTask(map, top);
  return [...(first ? [first] : []), ...(second ? [second] : [])];
}

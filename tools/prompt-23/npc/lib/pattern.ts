/**
 * The pattern definition used by every Prompt 23 NPC meter on today's build.
 *
 * Today's street people (the hologram `CityCrowd`) have no pattern objects. What the code
 * decides for a person at a moment is the branch of `poseAtHour` (people.ts:102) that applies,
 * on the one route the person is bound to for life (city-engine.ts:436), in one direction.
 * So:
 *
 *   activity = the `poseAtHour` branch (9 kinds, 8 of them drawn)
 *   pattern  = (activity, route, direction)
 *   dwell    = how long one unbroken stretch of the same pattern lasts for one person
 *
 * Route is the tile key plus the route index. Direction is `pose.dir` (+1 toward the
 * destination, -1 toward home). Everything finer (pace, door offset, departure minute) is a
 * continuous parameter of the same pattern, not a different pattern.
 */

export const ACTIVITY = {
  indoors: 0,
  walkOut: 1,
  atDestination: 2,
  walkHome: 3,
  lunch: 4,
  closedSchoolWalk: 5,
  nightWalk: 6,
  deliver: 7,
  drive: 8,
} as const;

export type ActivityCode = (typeof ACTIVITY)[keyof typeof ACTIVITY];

export const ACTIVITY_NAME: Record<ActivityCode, string> = {
  0: "indoors (not drawn)",
  1: "walking to the destination",
  2: "standing at the destination door",
  3: "walking home",
  4: "out for lunch",
  5: "on the street because school is closed",
  6: "night shift walk",
  7: "delivery loop",
  8: "driving loop",
};

export const VISIBLE_ACTIVITIES = 8;

/** Every `doing` sentence `poseAtHour` can return, mapped to its branch. */
const DOING: Record<string, ActivityCode> = {
  "Driving this street": ACTIVITY.drive,
  "Delivering along this street": ACTIVITY.deliver,
  "Night shift, walking between jobs": ACTIVITY.nightWalk,
  "Indoors after the night shift": ACTIVITY.indoors,
  "School is closed, so they are on the street instead of in class": ACTIVITY.closedSchoolWalk,
  "Out for lunch": ACTIVITY.lunch,
  "Indoors at home": ACTIVITY.indoors,
  "Walking to the destination": ACTIVITY.walkOut,
  "At school": ACTIVITY.atDestination,
  "At the hospital": ACTIVITY.atDestination,
  "At the destination": ACTIVITY.atDestination,
  "Walking home": ACTIVITY.walkHome,
};

export const DOING_SENTENCES = Object.keys(DOING).length;

export function activityOf(doing: string): ActivityCode {
  const code = DOING[doing];
  if (code === undefined) throw new Error(`unknown behaviour "${doing}": poseAtHour gained a branch, update lib/pattern.ts`);
  return code;
}

/** One integer per (activity, route, direction). `route` is a global route number. */
export function patternKey(activity: number, route: number, dir: number): number {
  return (route * 16 + activity) * 2 + (dir > 0 ? 1 : 0);
}

export function describeKey(key: number): { activity: ActivityCode; route: number; dir: 1 | -1 } {
  const dir = key % 2 === 1 ? 1 : -1;
  const rest = Math.floor(key / 2);
  return { activity: (rest % 16) as ActivityCode, route: Math.floor(rest / 16), dir };
}

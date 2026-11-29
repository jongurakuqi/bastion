/**
 * Who is on a street, and where that person is at a given hour.
 * Pure functions of a tile seed. The same seed and the same hour put the same
 * person at the same door. Nothing here reads the clock on the wall.
 */

import { hash01 } from "./geo";
import { KIND } from "./types";

export const ROLES = [
  "office",
  "shop",
  "student",
  "teacher",
  "nurse",
  "retiree",
  "child",
  "night",
  "delivery",
  "driver",
] as const;

export type RoleName = (typeof ROLES)[number];

const FIRST = [
  "Mara", "Jonas", "Ade", "Lea", "Omar", "Nina", "Theo", "Hana",
  "Idris", "Vera", "Nico", "Amina", "Paul", "Noor", "Erik", "Sable",
  "Rafi", "Ines", "Owen", "Lila", "Kenji", "Ruth", "Ivo", "Chioma",
];
const LAST = [
  "Keller", "Okoye", "Berg", "Santos", "Rahman", "Vogel", "Diallo", "Petrov",
  "Nwosu", "Lind", "Costa", "Abebe", "Moreau", "Iqbal", "Novak", "Adebayo",
];
const AGES = ["child", "teen", "adult", "older"] as const;

export type PersonIdentity = {
  name: string;
  age: (typeof AGES)[number];
  role: RoleName;
  roleId: number;
};

export function roleFor(seed: number, index: number, destKind: number): number {
  const u = hash01(seed + index * 41 + 3);
  if (index % 16 === 0) return 9;
  if (index % 16 === 1) return 8;
  if (destKind === KIND.hospital && u < 0.5) return 4;
  if (destKind === KIND.school) return u < 0.18 ? 3 : u < 0.72 ? 2 : 6;
  if (u < 0.08) return 7;
  if (u < 0.16) return 5;
  if (u < 0.22) return 6;
  if (u < 0.4) return 1;
  return 0;
}

export function personIdentity(seed: number, index: number, destKind: number): PersonIdentity {
  const roleId = roleFor(seed, index, destKind);
  const a = Math.floor(hash01(seed + index * 13 + 1) * FIRST.length);
  const b = Math.floor(hash01(seed + index * 29 + 2) * LAST.length);
  const agePick = hash01(seed + index * 7 + 4);
  let age: (typeof AGES)[number] = "adult";
  if (roleId === 6 || roleId === 2) age = agePick < 0.45 ? "child" : "teen";
  else if (roleId === 5) age = "older";
  else if (agePick > 0.86) age = "older";
  else if (agePick < 0.08) age = "teen";
  return { name: `${FIRST[a]} ${LAST[b]}`, age, role: ROLES[roleId] ?? "office", roleId };
}

export type DayPose = {
  /** 0 indoors, 1 on the street, 2 at the destination door. */
  mode: 0 | 1 | 2;
  /** Metres from the home door toward the destination. */
  metres: number;
  dir: 1 | -1;
  doing: string;
  next: string;
  timeline: string;
};

function hhmm(hour: number): string {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  const m = Math.floor((hour - Math.floor(hour)) * 60 + 1e-6);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

function ping(metres: number, lengthM: number, dir: 1 | -1): { metres: number; dir: 1 | -1 } {
  const span = Math.max(8, lengthM);
  let m = metres;
  let d = dir;
  const laps = Math.floor(Math.abs(m) / span);
  m = m - laps * span * Math.sign(m || 1);
  if (m < 0) m = 0;
  if (laps % 2 === 1) d = (d * -1) as 1 | -1;
  return { metres: Math.max(0, Math.min(span, m)), dir: d };
}

/**
 * Weekday: leave between 07:06 and 08:30, walk the route, stay, walk home.
 * A school closure keeps pupils and teachers on the street through the teaching day.
 * Night staff are out around 01:00 and indoors at 08:30.
 */
export function poseAtHour(input: {
  hour: number;
  weekend: boolean;
  u: number;
  roleId: number;
  speed: number;
  lengthM: number;
  schoolClosed: boolean;
  destKind: number;
}): DayPose {
  const lengthM = Math.max(20, input.lengthM);
  const speed = Math.max(0.6, input.speed);
  const hour = ((input.hour % 24) + 24) % 24;
  const tripH = lengthM / speed / 3600;
  const schoolRole = input.roleId === 2 || input.roleId === 3 || input.roleId === 6 || input.destKind === KIND.school;

  if (input.roleId === 9 || input.roleId === 8) {
    const pace = input.roleId === 9 ? speed : Math.min(speed, 2.2);
    const along = ((hour * 3600 * pace) / lengthM) % 1;
    return {
      mode: 1,
      metres: along * lengthM,
      dir: hour < 12 ? 1 : -1,
      doing: input.roleId === 9 ? "Driving this street" : "Delivering along this street",
      next: "Keeps the loop until the shift ends",
      timeline: "On the road through the day. This is context traffic, not a full vehicle model.",
    };
  }

  if (input.roleId === 7) {
    const out = hour >= 19 || hour < 6.5;
    return {
      mode: out ? 1 : 0,
      metres: out ? ((hour < 6.5 ? hour + 5 : hour - 19) / 11.5) * lengthM : 0,
      dir: 1,
      doing: out ? "Night shift, walking between jobs" : "Indoors after the night shift",
      next: out ? "Off the street after 06:30" : "Out again at 19:00",
      timeline: "19:00 out for the night shift. 06:30 back indoors.",
    };
  }

  if (input.schoolClosed && schoolRole && !input.weekend && hour >= 8 && hour < 15) {
    const along = ((hour - 8) / 7) * lengthM;
    const bounced = ping(along, lengthM, 1);
    return {
      mode: 1,
      metres: bounced.metres,
      dir: bounced.dir,
      doing: "School is closed, so they are on the street instead of in class",
      next: "Home after 15:00",
      timeline: "08:00 to 15:00 outside because schools are closed. Home after that.",
    };
  }

  const depart = input.weekend ? 10 + input.u * 1.6 : input.roleId === 5 ? 10.2 + input.u * 0.8 : 7.1 + input.u * 1.4;
  const stay = input.roleId === 5 ? 2.5 : input.weekend ? 2 + input.u * 2 : 7.5 + input.u * 1.2;
  const arrive = depart + tripH;
  const leave = arrive + stay;
  const back = leave + tripH;
  const lunch = !input.weekend && hour >= 12.1 && hour < 13.4 && input.u < 0.28 && input.roleId !== 5;

  const timeline = `Leave ${hhmm(depart)}. Arrive ${hhmm(arrive)}. Leave again ${hhmm(leave)}. Home ${hhmm(back)}.`;

  if (lunch) {
    const along = ((hour - 12.1) / 1.3) * lengthM * 0.45;
    return {
      mode: 1,
      metres: Math.max(8, lengthM - along),
      dir: -1,
      doing: "Out for lunch",
      next: `Back inside by ${hhmm(13.4)}`,
      timeline,
    };
  }

  if (hour < depart || hour >= back) {
    return { mode: 0, metres: 0, dir: -1, doing: "Indoors at home", next: `Leaves at ${hhmm(depart)}`, timeline };
  }
  if (hour < arrive) {
    const metres = Math.max(0, Math.min(lengthM, (hour - depart) * 3600 * speed));
    return { mode: 1, metres, dir: 1, doing: "Walking to the destination", next: `Arrives at ${hhmm(arrive)}`, timeline };
  }
  if (hour < leave) {
    const place = input.destKind === KIND.school ? "At school" : input.destKind === KIND.hospital ? "At the hospital" : "At the destination";
    return { mode: 2, metres: lengthM, dir: 1, doing: place, next: `Leaves at ${hhmm(leave)}`, timeline };
  }
  const metres = Math.max(0, Math.min(lengthM, lengthM - (hour - leave) * 3600 * speed));
  return { mode: 1, metres, dir: -1, doing: "Walking home", next: `Home at ${hhmm(back)}`, timeline };
}

/** 0..1 of the sample that the schedule puts outdoors. Used to check a tile, not to draw. */
export function outdoorShare(hour: number, weekend: boolean, schoolClosed: boolean, n: number, seed: number, lengthM: number, speedFor: (i: number) => number, destKindFor: (i: number) => number): number {
  if (n <= 0) return 0;
  let out = 0;
  for (let i = 0; i < n; i++) {
    const roleId = roleFor(seed, i, destKindFor(i));
    const pose = poseAtHour({
      hour,
      weekend,
      u: hash01(seed + i * 17 + 5),
      roleId,
      speed: speedFor(i),
      lengthM,
      schoolClosed,
      destKind: destKindFor(i),
    });
    if (pose.mode !== 0) out++;
  }
  return out / n;
}

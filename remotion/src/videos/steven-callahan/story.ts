// Steven Callahan. Timed to words.json (219 words, 65.735 s).
export const FPS = 30;
export const TOTAL = 1865;
export const D0 = 0.0;
export const PARK: V3 = [150, D0, -150];
export const POND_AT: V3 = [150, D0, -150];
export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
export const EXPLODE = 12.389; // smashed her hull (kick)
export const HIT = 41.574; // tore it open (kick)
export const FLAK = 48.193; // flares // hatch
export const PATCH = 44.310; // fork held
export const KETTLE = 36.352; // floating garden
export type Light = "day" | "golden";
export type Crowd = "none";
export type ShotDef = { id: number; a: number; b: number; light: Light; crowd: Crowd; tau: (t: number) => number; towns?: boolean };
export const SHOTS: ShotDef[] = [
  { id: 1, a: 0, b: 123, light: "day", crowd: "none", tau: (t) => t },
  { id: 2, a: 123, b: 311, light: "day", crowd: "none", tau: (t) => t },
  { id: 3, a: 311, b: 458, light: "day", crowd: "none", tau: (t) => t },
  { id: 4, a: 458, b: 582, light: "day", crowd: "none", tau: (t) => t },
  { id: 5, a: 582, b: 719, light: "day", crowd: "none", tau: (t) => t },
  { id: 6, a: 719, b: 853, light: "day", crowd: "none", tau: (t) => t },
  { id: 7, a: 853, b: 938, light: "golden", crowd: "none", tau: (t) => t },
  { id: 8, a: 938, b: 1050, light: "day", crowd: "none", tau: (t) => t },
  { id: 9, a: 1050, b: 1153, light: "day", crowd: "none", tau: (t) => t },
  { id: 10, a: 1153, b: 1267, light: "day", crowd: "none", tau: (t) => t },
  { id: 11, a: 1267, b: 1376, light: "golden", crowd: "none", tau: (t) => t },
  { id: 12, a: 1376, b: 1460, light: "day", crowd: "none", tau: (t) => t },
  { id: 13, a: 1460, b: 1552, light: "golden", crowd: "none", tau: (t) => t },
  { id: 14, a: 1552, b: 1642, light: "day", crowd: "none", tau: (t) => t },
  { id: 15, a: 1642, b: 1865, light: "golden", crowd: "none", tau: (t) => t },
];
export const XFADE: Record<number, number> = { 3: 8, 5: 8, 7: 8, 9: 8, 10: 8, 11: 8, 13: 8, 15: 8 };
export const FLASH_AT = 123;
export const shotAt = (f: number) => SHOTS.find((s) => f >= s.a && f < s.b) ?? SHOTS[SHOTS.length - 1];
export const layersAt = (f: number): { id: number; alpha: number }[] => {
  for (const s of SHOTS) {
    const x = XFADE[s.id];
    if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: s.id - 1, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
  }
  return [{ id: shotAt(f).id, alpha: 1 }];
};
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
type Shot = Partial<Cam> & { pos: V3; look: V3 };
type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
const run = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mix(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
const T = (f: number) => f / FPS;
const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
const S1a=(f:number)=>dolly([7.5, 4.8, 15.5],[0.6, 2.5, 0],pushK(f,0,0.0017),{fov:45,roll:0});
const S1b=(f:number)=>dolly([-6.2, 4.6, 14.5],[0.6, 2.4, 0],pushK(f,61,0.0017),{fov:43,roll:0.035});
const S2a=(f:number)=>dolly([-8.5, 6.0, 16.5],[0, 1.7, 0],pushK(f,123,0.0017),{fov:45,roll:0});
const S2b=(f:number)=>dolly([7, 5.6, 15],[0, 1.5999999999999999, 0],pushK(f,217,0.0017),{fov:43,roll:-0.035});
const S3a=(f:number)=>dolly([8.5, 6.0, 16.5],[0, 1.7, 0],pushK(f,311,0.0017),{fov:45,roll:0});
const S3b=(f:number)=>dolly([-7, 5.6, 15],[0, 1.5999999999999999, 0],pushK(f,384,0.0017),{fov:43,roll:0.035});
const S4a=(f:number)=>dolly([-3.6, 4.4, 12.5],[0, 1.7, 0],pushK(f,458,0.0017),{fov:45,roll:0});
const S4b=(f:number)=>dolly([3.4, 4.1, 11.5],[0, 1.5999999999999999, 0],pushK(f,520,0.0017),{fov:43,roll:-0.035});
const S5a=(f:number)=>dolly([3.6, 4.4, 12.5],[0, 1.7, 0],pushK(f,582,0.0017),{fov:45,roll:0});
const S5b=(f:number)=>dolly([-3.4, 4.1, 11.5],[0, 1.5999999999999999, 0],pushK(f,650,0.0017),{fov:43,roll:0.035});
const S6a=(f:number)=>dolly([-8.5, 6.0, 16.5],[0, 1.7, 0],pushK(f,719,0.0017),{fov:45,roll:0});
const S6b=(f:number)=>dolly([7, 5.6, 15],[0, 1.5999999999999999, 0],pushK(f,786,0.0017),{fov:43,roll:-0.035});
const S7a=(f:number)=>dolly([6.8, 5.2, 14],[0, 1.9, 0],pushK(f,853,0.0017),{fov:45,roll:0});
const S7b=(f:number)=>dolly([-5.8, 4.9, 13],[0, 1.7999999999999998, 0],pushK(f,895,0.0017),{fov:43,roll:0.035});
const S8a=(f:number)=>dolly([-6.8, 5.6, 14.5],[0, 2.3, 0],pushK(f,938,0.0017),{fov:45,roll:0});
const S8b=(f:number)=>dolly([5.8, 5.2, 13.5],[0, 2.1999999999999997, 0],pushK(f,994,0.0017),{fov:43,roll:-0.035});
const S9a=(f:number)=>dolly([7.5, 4.8, 15.5],[0.6, 2.5, 0],pushK(f,1050,0.0017),{fov:45,roll:0});
const S9b=(f:number)=>dolly([-6.2, 4.6, 14.5],[0.6, 2.4, 0],pushK(f,1101,0.0017),{fov:43,roll:0.035});
const S10a=(f:number)=>dolly([-5.2, 5.9, 13.5],[0, 3.2, 0],pushK(f,1153,0.0017),{fov:45,roll:0});
const S10b=(f:number)=>dolly([4.6, 5.6, 12.5],[0, 3.1, 0],pushK(f,1210,0.0017),{fov:43,roll:-0.035});
const S11a=(f:number)=>dolly([6.8, 5.2, 14],[0, 1.9, 0],pushK(f,1267,0.0017),{fov:45,roll:0});
const S11b=(f:number)=>dolly([-5.8, 4.9, 13],[0, 1.7999999999999998, 0],pushK(f,1321,0.0017),{fov:43,roll:0.035});
const S12a=(f:number)=>dolly([-6.8, 5.6, 14.5],[0, 2.3, 0],pushK(f,1376,0.0017),{fov:45,roll:0});
const S12b=(f:number)=>dolly([5.8, 5.2, 13.5],[0, 2.1999999999999997, 0],pushK(f,1418,0.0017),{fov:43,roll:-0.035});
const S13a=(f:number)=>dolly([6.8, 5.2, 14],[0, 1.9, 0],pushK(f,1460,0.0017),{fov:45,roll:0});
const S13b=(f:number)=>dolly([-5.8, 4.9, 13],[0, 1.7999999999999998, 0],pushK(f,1506,0.0017),{fov:43,roll:0.035});
const S14a=(f:number)=>dolly([-6.8, 4.7, 14],[0, 2.3, 0],pushK(f,1552,0.0017),{fov:45,roll:0});
const S14b=(f:number)=>dolly([5.8, 4.5, 13],[0, 2.2, 0],pushK(f,1597,0.0017),{fov:43,roll:-0.035});
const S15a=(f:number)=>dolly([8.5, 6.0, 16.5],[0, 1.8, 0],pushK(f,1642,0.0017),{fov:45,roll:0});
const S15b=(f:number)=>dolly([-7, 5.6, 15],[0, 1.7, 0],pushK(f,1753,0.0017),{fov:43,roll:0.035});
const CAMS: Record<number, Key[]> = {
 1:[{f:0,s:S1a},{f:61,dur:26,s:S1b}],
 2:[{f:123,s:S2a},{f:217,dur:26,s:S2b}],
 3:[{f:311,s:S3a},{f:384,dur:26,s:S3b}],
 4:[{f:458,s:S4a},{f:520,dur:26,s:S4b}],
 5:[{f:582,s:S5a},{f:650,dur:26,s:S5b}],
 6:[{f:719,s:S6a},{f:786,dur:26,s:S6b}],
 7:[{f:853,s:S7a},{f:895,dur:26,s:S7b}],
 8:[{f:938,s:S8a},{f:994,dur:26,s:S8b}],
 9:[{f:1050,s:S9a},{f:1101,dur:26,s:S9b}],
 10:[{f:1153,s:S10a},{f:1210,dur:26,s:S10b}],
 11:[{f:1267,s:S11a},{f:1321,dur:26,s:S11b}],
 12:[{f:1376,s:S12a},{f:1418,dur:26,s:S12b}],
 13:[{f:1460,s:S13a},{f:1506,dur:26,s:S13b}],
 14:[{f:1552,s:S14a},{f:1597,dur:26,s:S14b}],
 15:[{f:1642,s:S15a},{f:1753,dur:26,s:S15b}],
};
const KICKS: [number, number][] = [[HIT, 0.45], [EXPLODE, 0.7]];
export const kickAt = (t: number) => {
  let a = 0;
  for (const [t0, g] of KICKS) {
    const n = Math.floor((t - t0) * FPS + 1e-6);
    if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
  }
  return a;
};
export const camAt = (id: number, f: number): Cam => {
  const c = run(CAMS[id], f), a = kickAt(SHOTS[id - 1].tau(T(f)));
  if (!a) return c;
  const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
  const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
  const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a;
  return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
};
export const keyEnd = (id: number, f: number) => {
  let e = 0;
  for (const k of CAMS[id]) if (f >= k.f) e = k.f + (k.cut ? 0 : k.dur ?? 24);
  return Math.max(f, e);
};
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
export const DOF: Dof[] = [
{f:0,cInf:7,focus:()=>[0,1.7,0]}, {f:123,cInf:5,focus:()=>[0,1.7,0]}, {f:311,cInf:0,focus:()=>[0,1.7,0]}, {f:458,cInf:6,focus:()=>[0,1.7,0]}, {f:582,cInf:8,focus:()=>[0,1.7,0]}, {f:719,cInf:7,focus:()=>[0,1.7,0]}, {f:853,cInf:6,focus:()=>[0,1.7,0]}, {f:938,cInf:7,focus:()=>[0,1.7,0]}, {f:1050,cInf:5,focus:()=>[0,1.7,0]}, {f:1153,cInf:7,focus:()=>[0,1.7,0]}, {f:1267,cInf:8,focus:()=>[0,1.7,0]}, {f:1376,cInf:6,focus:()=>[0,1.7,0]}, {f:1460,cInf:7,focus:()=>[0,1.7,0]}, {f:1552,cInf:6,focus:()=>[0,1.7,0]}, {f:1642,cInf:6,focus:()=>[0,1.7,0]},
];
export const dofAt = (f: number) => {
  let i = 0; while (i + 1 < DOF.length && f >= DOF[i + 1].f) i++;
  const d = DOF[i], p = DOF[Math.max(0, i - 1)];
  const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
  return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
};
export const focusAt = (id: number, f: number): V3 => {
  const d = dofAt(f);
  return d.focus ? d.focus(f) : camAt(id, f).look;
};
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };
export const FOREGROUND: Fg[] = [];

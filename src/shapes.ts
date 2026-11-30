// Simple placeable shapes. A shape is (kind, position, size, rotation); the
// point cloud GJK sees is derived from it. Presets use the same description,
// so picking a preset just fills in the shape controls.

import type { Vec } from "./gjk.ts";

export interface ShapeSpec {
  kind: string;
  /** Center of the shape. */
  pos: Vec;
  /** Overall width; a cube of size 1 has edge length 1. */
  size: number;
  /** Degrees, about the vertical (y) axis. */
  rotation: number;
}

// Unit templates centered on the origin, spanning roughly [-0.5, 0.5].
const PHI = (1 + Math.sqrt(5)) / 2;
const ico = [
  [0, 1, PHI], [0, 1, -PHI], [0, -1, PHI], [0, -1, -PHI],
  [1, PHI, 0], [1, -PHI, 0], [-1, PHI, 0], [-1, -PHI, 0],
  [PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, 1], [-PHI, 0, -1],
].map((p) => {
  const n = Math.hypot(p[0], p[1], p[2]);
  return p.map((c) => (c / n) * 0.5);
});

const TEMPLATES: Record<string, Vec[]> = {
  cube: [-0.5, 0.5].flatMap((x) => [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => [x, y, z]))),
  tetrahedron: [[0.5, 0.5, 0.5], [0.5, -0.5, -0.5], [-0.5, 0.5, -0.5], [-0.5, -0.5, 0.5]],
  octahedron: [[0.5, 0, 0], [-0.5, 0, 0], [0, 0.5, 0], [0, -0.5, 0], [0, 0, 0.5], [0, 0, -0.5]],
  pyramid: [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5], [0, 0.5, 0]],
  prism: [-0.5, 0.5].flatMap((y) => [[-0.5, y, -0.4], [0.5, y, -0.4], [0, y, 0.4]]),
  sphere: ico,
};

export const KINDS = Object.keys(TEMPLATES);

export function shapePoints(spec: ShapeSpec): Vec[] {
  const tpl = TEMPLATES[spec.kind];
  if (!tpl) throw new Error(`unknown shape: ${spec.kind}`);
  const t = (spec.rotation * Math.PI) / 180;
  const c = Math.cos(t);
  const s = Math.sin(t);
  return tpl.map((p) => {
    let q = p.map((x) => x * spec.size);
    if (spec.rotation !== 0) q = [q[0] * c + q[2] * s, q[1], -q[0] * s + q[2] * c];
    return q.map((x, i) => x + spec.pos[i]);
  });
}

// ---- presets --------------------------------------------------------------
export interface Preset {
  name: string;
  a: ShapeSpec;
  b: ShapeSpec;
}

const cube = (x: number, y: number, z: number, size = 1): ShapeSpec => ({ kind: "cube", pos: [x, y, z], size, rotation: 0 });

export const PRESETS: Preset[] = [
  { name: "Overlapping cubes", a: cube(0.5, 0.5, 0.5), b: cube(1, 1, 1) },
  { name: "Separated cubes", a: cube(0.5, 0.5, 0.5), b: cube(2, 2, 2) },
  { name: "Cube touching cube (face)", a: cube(0.5, 0.5, 0.5), b: cube(1.5, 0.5, 0.5) },
  {
    name: "Tetrahedron in cube",
    a: cube(1, 1, 1, 2),
    b: { kind: "tetrahedron", pos: [1, 1, 1], size: 1, rotation: 0 },
  },
  {
    name: "Sphere and pyramid (separated)",
    a: { kind: "sphere", pos: [0, 0, 0], size: 2, rotation: 0 },
    b: { kind: "pyramid", pos: [2.2, 0, 0], size: 1.5, rotation: 0 },
  },
];

export const cloneSpec = (s: ShapeSpec): ShapeSpec => ({ ...s, pos: [...s.pos] });

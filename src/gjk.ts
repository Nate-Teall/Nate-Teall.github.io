// GJK as a step-by-step generator. The same GJKStep snapshots drive
// Step / Run / Back in the UI. This type is the contract between the
// algorithm and the scenes: scenes only read steps, never run GJK themselves.
//
// The 2D and 3D differ with how the simplex is updated, so the updateSimplex()
// function is split by dimension. The rest of the algorithm is shared.

export type Vec = number[];

/** A point of the Minkowski difference A - B, plus the points that made it. */
export interface SupportPoint {
  point: Vec; // a - b
  a: Vec; // support point on shape A
  b: Vec; // support point on shape B
}

export type Phase =
  | "init" // first support point found
  | "support" // new support point found along direction and added
  | "update" // simplex reduced, next direction chosen
  | "collision"
  | "separated";

export interface GJKStep {
  phase: Phase;
  iteration: number;
  /** Simplex vertices after this step (a fresh array every step). */
  simplex: SupportPoint[];
  /** Direction the next/most recent support query used. null once finished with a hit. */
  direction: Vec | null;
  /** Support point found in this step, if any. */
  newPoint: SupportPoint | null;
  /** null while running; true/false on the final step. */
  collision: boolean | null;
  /** Human-readable explanation for the sidebar. */
  message: string;
}

// Tolerance for "touching" and the iteration cap for degenerate input.
const EPS = 1e-9;
const MAX_ITER = 100;

// ---- vector helpers -------------------------------------------------------
const dot = (u: Vec, v: Vec) => u.reduce((s, x, i) => s + x * v[i], 0);
const sub = (u: Vec, v: Vec) => u.map((x, i) => x - v[i]);
const neg = (u: Vec) => u.map((x) => -x);
const norm = (u: Vec) => Math.sqrt(dot(u, u));
const cross2 = (u: Vec, v: Vec) => u[0] * v[1] - u[1] * v[0];
const cross3 = (u: Vec, v: Vec): Vec => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];

function furthestPoint(shape: Vec[], dir: Vec): Vec {
  let best = shape[0];
  let bestDot = -Infinity;
  for (const p of shape) {
    const d = dot(p, dir);
    if (d > bestDot) {
      bestDot = d;
      best = p;
    }
  }
  return best;
}

export function support(a: Vec[], b: Vec[], dir: Vec): SupportPoint {
  const pa = furthestPoint(a, dir);
  const pb = furthestPoint(b, neg(dir));
  return { point: sub(pa, pb), a: pa, b: pb };
}

/** Perpendicular to edge (2D), flipped to point toward target. */
function perpToward(edge: Vec, target: Vec): Vec {
  const p = [-edge[1], edge[0]];
  return dot(p, target) > 0 ? p : neg(p);
}

// ---- simplex update (2D) --------------------------------------------------
interface UpdateResult {
  simplex: SupportPoint[]; // new array, never mutated in place
  hit: boolean;
  direction: Vec | null;
  message: string;
}

/** `simplex` has the newest point last. Touching counts as a hit. */
function updateSimplex2D(simplex: SupportPoint[], eps: number): UpdateResult {
  const a = simplex[simplex.length - 1];
  const ao = neg(a.point);

  if (simplex.length === 2) {
    const b = simplex[0];
    const ab = sub(b.point, a.point);
    // Origin on the segment AB (collinear and between) -> touching/hit.
    const onLine = Math.abs(cross2(ab, ao)) <= eps * (norm(ab) + 1);
    const t = dot(ao, ab) / (dot(ab, ab) || 1);
    if (onLine && t >= -eps && t <= 1 + eps) {
      return {
        simplex: [...simplex],
        hit: true,
        direction: null,
        message: "The origin lies on the segment: collision.",
      };
    }
    return {
      simplex: [...simplex],
      hit: false,
      direction: perpToward(ab, ao),
      message: "Line segment: search perpendicular to it, toward the origin.",
    };
  }

  // triangle: simplex = [c, b, a]
  const c = simplex[0];
  const b = simplex[1];
  const ab = sub(b.point, a.point);
  const ac = sub(c.point, a.point);
  const abPerp = perpToward(ab, neg(ac)); // away from c
  const acPerp = perpToward(ac, neg(ab)); // away from b
  if (dot(abPerp, ao) > eps) {
    return {
      simplex: [b, a],
      hit: false,
      direction: abPerp,
      message: "Origin is outside edge AB: drop C and search past AB.",
    };
  }
  if (dot(acPerp, ao) > eps) {
    return {
      simplex: [c, a],
      hit: false,
      direction: acPerp,
      message: "Origin is outside edge AC: drop B and search past AC.",
    };
  }
  return {
    simplex: [...simplex],
    hit: true,
    direction: null,
    message: "The triangle contains the origin: collision.",
  };
}

// ---- simplex update (3D) --------------------------------------------------
// Simplex is ordered oldest..newest; the newest point (A) is last.

/** Segment [b, a]: keep the segment, or fall back to the single point a. */
function line3D(b: SupportPoint, a: SupportPoint, eps: number): UpdateResult {
  const ab = sub(b.point, a.point);
  const ao = neg(a.point);
  if (dot(ab, ao) > eps) {
    const t = dot(ao, ab) / dot(ab, ab);
    const d = cross3(cross3(ab, ao), ab); // perpendicular to AB, toward the origin
    if (norm(d) <= eps * (norm(ab) + 1) && t <= 1 + eps) {
      return {
        simplex: [b, a],
        hit: true,
        direction: null,
        message: "The origin lies on the segment: collision.",
      };
    }
    return {
      simplex: [b, a],
      hit: false,
      direction: d,
      message: "Origin is beside the segment: search perpendicular to it.",
    };
  }
  return {
    simplex: [a],
    hit: false,
    direction: ao,
    message: "Origin is behind A: drop the other point and search straight at the origin.",
  };
}

/** Triangle [c, b, a]. */
function triangle3D(c: SupportPoint, b: SupportPoint, a: SupportPoint, eps: number): UpdateResult {
  const ab = sub(b.point, a.point);
  const ac = sub(c.point, a.point);
  const ao = neg(a.point);
  const abc = cross3(ab, ac);

  if (dot(cross3(abc, ac), ao) > eps) {
    // outside edge AC
    if (dot(ac, ao) > eps) {
      return {
        simplex: [c, a],
        hit: false,
        direction: cross3(cross3(ac, ao), ac),
        message: "Origin is outside edge AC: drop B and search past AC.",
      };
    }
    return line3D(b, a, eps);
  }
  if (dot(cross3(ab, abc), ao) > eps) {
    // outside edge AB
    return line3D(b, a, eps);
  }

  const side = dot(abc, ao);
  if (Math.abs(side) <= eps * (norm(abc) + 1)) {
    return {
      simplex: [c, b, a],
      hit: true,
      direction: null,
      message: "The origin lies on the triangle: collision.",
    };
  }
  if (side > 0) {
    return {
      simplex: [c, b, a],
      hit: false,
      direction: abc,
      message: "Origin is above the triangle: search along its normal.",
    };
  }
  return {
    simplex: [b, c, a],
    hit: false,
    direction: neg(abc),
    message: "Origin is below the triangle: flip it and search along the other normal.",
  };
}

/** Tetrahedron [d, c, b, a]. */
function tetrahedron3D(simplex: SupportPoint[], eps: number): UpdateResult {
  const [d, c, b, a] = simplex;
  const ab = sub(b.point, a.point);
  const ac = sub(c.point, a.point);
  const ad = sub(d.point, a.point);
  const ao = neg(a.point);

  // Degenerate (flat) tetrahedron: face orientation is ambiguous, so fall back
  // to the triangle containing the newest point.
  const vol = Math.abs(dot(cross3(ab, ac), ad));
  if (vol <= eps * (norm(ab) * norm(ac) * norm(ad) + 1)) {
    return triangle3D(c, b, a, eps);
  }

  // Each face contains A; orient its normal away from the opposite vertex.
  const out = (n: Vec, opposite: Vec) => (dot(n, opposite) > 0 ? neg(n) : n);
  const nABC = out(cross3(ab, ac), ad);
  const nACD = out(cross3(ac, ad), ab);
  const nADB = out(cross3(ad, ab), ac);

  if (dot(nABC, ao) > eps) {
    const r = triangle3D(c, b, a, eps);
    return { ...r, message: "Origin is outside face ABC: drop D. " + r.message };
  }
  if (dot(nACD, ao) > eps) {
    const r = triangle3D(d, c, a, eps);
    return { ...r, message: "Origin is outside face ACD: drop B. " + r.message };
  }
  if (dot(nADB, ao) > eps) {
    const r = triangle3D(b, d, a, eps);
    return { ...r, message: "Origin is outside face ADB: drop C. " + r.message };
  }
  return {
    simplex: [...simplex],
    hit: true,
    direction: null,
    message: "The tetrahedron contains the origin: collision.",
  };
}

function updateSimplex3D(simplex: SupportPoint[], eps: number): UpdateResult {
  const n = simplex.length;
  if (n === 2) return line3D(simplex[0], simplex[1], eps);
  if (n === 3) return triangle3D(simplex[0], simplex[1], simplex[2], eps);
  return tetrahedron3D(simplex, eps);
}

function updateSimplex(simplex: SupportPoint[], dim: number, eps: number): UpdateResult {
  return dim === 3 ? updateSimplex3D(simplex, eps) : updateSimplex2D(simplex, eps);
}

// ---- the algorithm --------------------------------------------------------
export function* gjk(a: Vec[], b: Vec[]): Generator<GJKStep, void, void> {
  const eps = EPS;
  const maxIter = MAX_ITER;
  const dim = a[0].length;

  const initDir = Array.from({ length: dim }, (_, i) => (i === 0 ? 1 : 0));
  let simplex: SupportPoint[] = [support(a, b, initDir)];
  let direction: Vec = neg(simplex[0].point);

  yield {
    phase: "init",
    iteration: 0,
    simplex: [...simplex],
    direction: initDir,
    newPoint: simplex[0],
    collision: null,
    message: "Pick an arbitrary direction and take the first support point.",
  };

  for (let iter = 1; iter <= maxIter; iter++) {
    // Origin coincides with a simplex vertex: shapes touch.
    if (norm(direction) <= eps) {
      yield {
        phase: "collision",
        iteration: iter,
        simplex: [...simplex],
        direction: null,
        newPoint: null,
        collision: true,
        message: "The origin is a vertex of the Minkowski difference: touching.",
      };
      return;
    }

    const p = support(a, b, direction);

    if (dot(p.point, direction) < -eps) {
      yield {
        phase: "separated",
        iteration: iter,
        simplex: [...simplex],
        direction,
        newPoint: p,
        collision: false,
        message:
          "The new support point did not pass the origin, so no point of A - B can: no collision.",
      };
      return;
    }

    simplex = [...simplex, p];
    yield {
      phase: "support",
      iteration: iter,
      simplex: [...simplex],
      direction,
      newPoint: p,
      collision: null,
      message: "Found a support point past the origin along the search direction.",
    };

    const r = updateSimplex(simplex, dim, eps);
    simplex = r.simplex;
    if (r.hit) {
      yield {
        phase: "collision",
        iteration: iter,
        simplex: [...simplex],
        direction: null,
        newPoint: null,
        collision: true,
        message: r.message,
      };
      return;
    }
    direction = r.direction!;
    yield {
      phase: "update",
      iteration: iter,
      simplex: [...simplex],
      direction,
      newPoint: null,
      collision: null,
      message: r.message,
    };
  }

  // Iteration cap: only reachable through degenerate/numerically bad input.
  yield {
    phase: "separated",
    iteration: maxIter,
    simplex: [...simplex],
    direction,
    newPoint: null,
    collision: false,
    message: "Iteration limit reached; reporting no collision.",
  };
}

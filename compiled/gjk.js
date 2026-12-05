// GJK as a step-by-step generator. The same GJKStep snapshots drive
// Step / Run / Back in the UI. This type is the contract between the
// algorithm and the scenes: scenes only read steps, never run GJK themselves.
//
// Vectors are plain number[] so the vector math is dimension-generic; only
// the simplex update differs between 2D and 3D (dimension = a[0].length).
// Tolerance for "touching" and the iteration cap for degenerate input.
const EPS = 1e-9;
const MAX_ITER = 100;
// ---- vector helpers -------------------------------------------------------
const dot = (u, v) => u.reduce((s, x, i) => s + x * v[i], 0);
const sub = (u, v) => u.map((x, i) => x - v[i]);
const neg = (u) => u.map((x) => -x);
const norm = (u) => Math.sqrt(dot(u, u));
const cross2 = (u, v) => u[0] * v[1] - u[1] * v[0];
const cross3 = (u, v) => [
  u[1] * v[2] - u[2] * v[1],
  u[2] * v[0] - u[0] * v[2],
  u[0] * v[1] - u[1] * v[0],
];
function furthestPoint(shape, dir) {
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
export function support(a, b, dir) {
  const pa = furthestPoint(a, dir);
  const pb = furthestPoint(b, neg(dir));
  return { point: sub(pa, pb), a: pa, b: pb };
}
/** Perpendicular to edge (2D), flipped to point toward target. */
function perpToward(edge, target) {
  const p = [-edge[1], edge[0]];
  return dot(p, target) > 0 ? p : neg(p);
}
/** `simplex` has the newest point last. Touching counts as a hit. */
function updateSimplex2D(simplex, eps) {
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
        message:
          "Luckily, the origin lies on the segment, so we know there's a collision!",
      };
    }
    return {
      simplex: [...simplex],
      hit: false,
      direction: perpToward(ab, ao),
      message:
        "We currently have a line, segment, so our next search direction is perpendicular to the segment, toward the origin. Then repear the support step to find the next point in A - B, and add it to the simplex.",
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
      message:
        "Origin is currently outside edge AB, so drop C and search perpendicular to AB towards the origin. We will just keep the points that are closest to the origin, and drop the other point to make a new triangle simplex until we find the origin encased in the triangle, or that containing the origin is impossible.",
    };
  }
  if (dot(acPerp, ao) > eps) {
    return {
      simplex: [c, a],
      hit: false,
      direction: acPerp,
      message:
        "Origin is currently outside edge AC, so drop B and search perpendicular to AC towards the origin. We will just keep the points that are closest to the origin, and drop the other point to make a new triangle simplex until we find the origin encased in the triangle, or that containing the origin is impossible.",
    };
  }
  return {
    simplex: [...simplex],
    hit: true,
    direction: null,
    message:
      "Now our triangle simplex contains the origin, so we know there's a collision!",
  };
}
// ---- simplex update (3D) --------------------------------------------------
// Simplex is ordered oldest..newest; the newest point (A) is last.
/** Segment [b, a]: keep the segment, or fall back to the single point a. */
function line3D(b, a, eps) {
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
        message:
          "Luckily, the origin lies on the segment, so we know there's a collision.",
      };
    }
    return {
      simplex: [b, a],
      hit: false,
      direction: d,
      message:
        "The origin is beside the segment, so we search perpendicular to the segment toward the origin and add our next support point to the simplex making a triangle.",
    };
  }
  return {
    simplex: [a],
    hit: false,
    direction: ao,
    message:
      "The origin is directly behind A, so drop the other point and search straight at the origin. We will be making a new line segment simplex here since B was not a good addition to the simplex.",
  };
}
/** Triangle [c, b, a]. */
function triangle3D(c, b, a, eps) {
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
        message:
          "The origin is outside edge AC, so drop B and search perpendicular to AC towards the origin. We will be making a new triangle simplex here since B was not a good addition to the simplex.",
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
      message:
        "Luckily, the origin lies on the triangle, so we know there's a collision!",
    };
  }
  if (side > 0) {
    return {
      simplex: [c, b, a],
      hit: false,
      direction: abc,
      message:
        "The origin is above the triangle, so we search along its normal toward the origin to find our next point to make the tetrahedron simplex.",
    };
  }
  return {
    simplex: [b, c, a],
    hit: false,
    direction: neg(abc),
    message:
      "The origin is below the triangle, so we flip its orientation and search along its normal toward the origin to find our next point to make the tetrahedron simplex.",
  };
}
/** Tetrahedron [d, c, b, a]. */
function tetrahedron3D(simplex, eps) {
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
  const out = (n, opposite) => (dot(n, opposite) > 0 ? neg(n) : n);
  const nABC = out(cross3(ab, ac), ad);
  const nACD = out(cross3(ac, ad), ab);
  const nADB = out(cross3(ad, ab), ac);
  if (dot(nABC, ao) > eps) {
    const r = triangle3D(c, b, a, eps);
    return {
      ...r,
      message:
        "The origin is outside face ABC, so we drop D and search along ABC's normal toward the origin to find a new point for our tetrahedron simplex.",
    };
  }
  if (dot(nACD, ao) > eps) {
    const r = triangle3D(d, c, a, eps);
    return {
      ...r,
      message:
        "The origin is outside face ACD, so we drop B and search along ACD's normal toward the origin to find a new point for our tetrahedron simplex.",
    };
  }
  if (dot(nADB, ao) > eps) {
    const r = triangle3D(b, d, a, eps);
    return {
      ...r,
      message:
        "The origin is outside face ADB, so we drop C and search along ADB's normal toward the origin to find a new point for our tetrahedron simplex.",
    };
  }
  return {
    simplex: [...simplex],
    hit: true,
    direction: null,
    message:
      "The tetrahedron contains the origin, so we know there's a collision!",
  };
}
function updateSimplex3D(simplex, eps) {
  const n = simplex.length;
  if (n === 2) return line3D(simplex[0], simplex[1], eps);
  if (n === 3) return triangle3D(simplex[0], simplex[1], simplex[2], eps);
  return tetrahedron3D(simplex, eps);
}
function updateSimplex(simplex, dim, eps) {
  return dim === 3
    ? updateSimplex3D(simplex, eps)
    : updateSimplex2D(simplex, eps);
}
// ---- the algorithm --------------------------------------------------------
export function* gjk(a, b) {
  const eps = EPS;
  const maxIter = MAX_ITER;
  const dim = a[0].length;
  const initDir = Array.from({ length: dim }, (_, i) => (i === 0 ? 1 : 0));
  let simplex = [support(a, b, initDir)];
  let direction = neg(simplex[0].point);
  yield {
    phase: "init",
    iteration: 0,
    simplex: [...simplex],
    direction: initDir,
    newPoint: simplex[0],
    collision: null,
    message:
      "Pick an arbitrary direction and take the first support point. Most algorithms just pick the x-axis. \n\nWith our direction we find the furthest point in A minus the furthest point in B in the opposite direction, and subtract them to get a point A - B to start our simplex. \n\nThe pink vector is the direction we search in, the yellow point is our next point for the simplex, and the grey line shows the points on A and B that it came from.",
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
        message:
          "The origin is a vertex of the Minkowski difference, so we have a collision!",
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
          "The new support point did not pass the origin, so no point of A - B can. These are the points that are furthest in the direction of the origin, so no collision possible.",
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
      message:
        "For every furture search direction we look towards the origin. \n\nFor a point, this is just towards the origin. For a line segment, this is perpendicular to the line segment. For a triangle, this is the normal of the triangle. For a tetrahedron, this is the normal of the face that is closest to the origin. \n\nUsing this direction, we find the furthest point in A - the furthest point in B in the opposite direction, and subtract them to get A - B.",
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
    direction = r.direction;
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

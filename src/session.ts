// A Session owns one GJK run: it pulls steps from the generator on demand and
// keeps them in a history so Back is just moving an index. No DOM in here.

import { gjk, type GJKStep, type SupportPoint, type Vec } from "./gjk.ts";

export class Session {
  private gen: Generator<GJKStep, void, void>;
  private history: GJKStep[] = [];
  private idx = -1; // -1 = not started
  private exhausted = false;

  readonly a: Vec[];
  readonly b: Vec[];

  constructor(a: Vec[], b: Vec[]) {
    this.a = a;
    this.b = b;
    this.gen = gjk(a, b);
  }

  /** The step currently shown, or null before the first step. */
  get current(): GJKStep | null {
    return this.idx >= 0 ? this.history[this.idx] : null;
  }

  get finished(): boolean {
    const c = this.current;
    return c !== null && c.collision !== null;
  }

  /** Distinct support points found by the steps up to and including the current one. */
  get discovered(): SupportPoint[] {
    const seen = new Set<string>();
    const out: SupportPoint[] = [];
    for (const step of this.history.slice(0, this.idx + 1)) {
      const p = step.newPoint;
      if (!p) continue;
      const key = p.point.join(",");
      if (!seen.has(key)) {
        seen.add(key);
        out.push(p);
      }
    }
    return out;
  }

  get canBack(): boolean {
    return this.idx >= 0;
  }

  get stepNumber(): number {
    return this.idx + 1;
  }

  /** Advance one step (replaying history if we went back). Returns the new current step. */
  next(): GJKStep | null {
    if (this.idx + 1 < this.history.length) {
      this.idx++;
    } else if (!this.exhausted) {
      const r = this.gen.next();
      if (r.done) {
        this.exhausted = true;
        return this.current;
      }
      this.history.push(r.value);
      this.idx++;
    }
    return this.current;
  }

  /** Go back one step; from the first step this returns to "not started". */
  back(): GJKStep | null {
    if (this.idx >= 0) this.idx--;
    return this.current;
  }

  /** Advance until the run finishes. */
  runToEnd(): GJKStep | null {
    while (!this.finished && !(this.exhausted && this.idx + 1 >= this.history.length)) {
      this.next();
    }
    return this.current;
  }
}

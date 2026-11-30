// A Session owns one GJK run: it pulls steps from the generator on demand and
// keeps them in a history so Back is just moving an index. No DOM in here.
import { gjk } from "./gjk.js";
export class Session {
    gen;
    history = [];
    idx = -1; // -1 = not started
    exhausted = false;
    a;
    b;
    constructor(a, b) {
        this.a = a;
        this.b = b;
        this.gen = gjk(a, b);
    }
    /** The step currently shown, or null before the first step. */
    get current() {
        return this.idx >= 0 ? this.history[this.idx] : null;
    }
    get finished() {
        const c = this.current;
        return c !== null && c.collision !== null;
    }
    /** Distinct support points found by the steps up to and including the current one. */
    get discovered() {
        const seen = new Set();
        const out = [];
        for (const step of this.history.slice(0, this.idx + 1)) {
            const p = step.newPoint;
            if (!p)
                continue;
            const key = p.point.join(",");
            if (!seen.has(key)) {
                seen.add(key);
                out.push(p);
            }
        }
        return out;
    }
    get canBack() {
        return this.idx >= 0;
    }
    get stepNumber() {
        return this.idx + 1;
    }
    /** Advance one step (replaying history if we went back). Returns the new current step. */
    next() {
        if (this.idx + 1 < this.history.length) {
            this.idx++;
        }
        else if (!this.exhausted) {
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
    back() {
        if (this.idx >= 0)
            this.idx--;
        return this.current;
    }
    /** Advance until the run finishes. */
    runToEnd() {
        while (!this.finished && !(this.exhausted && this.idx + 1 >= this.history.length)) {
            this.next();
        }
        return this.current;
    }
}

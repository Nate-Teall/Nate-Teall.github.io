// Contract between the page shell and the 2D / 3D scenes.
// The shell owns the Session and calls render() whenever the displayed step
// changes. Scenes only draw; they never run GJK.

import type { GJKStep, SupportPoint, Vec } from "./gjk.ts";

export interface SceneOptions {
  showMinkowski: boolean;
  /** Minkowski-difference points found by the steps shown so far (respects Back). */
  discovered: SupportPoint[];
}

/** `delta` is the movement in scene coordinates since the last call. */
export type DragHandler = (which: 0 | 1, delta: Vec) => void;

export interface Scene {
  readonly dim: 2 | 3;
  /**
   * Set the shapes for the next run (called on load, Reset, and whenever the
   * user edits or drags a shape). `reframe` is false for edits, so the camera
   * or view the user has set up is kept.
   */
  setShapes(a: Vec[], b: Vec[], reframe?: boolean): void;
  /** Set by the shell. Scenes call it when the user drags a shape (which: 0 = A, 1 = B). */
  onShapeDrag?: DragHandler | null;
  /** Draw the given step, or just the shapes when step is null. */
  render(step: GJKStep | null, opts: SceneOptions): void;
  /** Called when the tab becomes visible, so the scene can resize its canvas. */
  resize(): void;
}

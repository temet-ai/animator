// The contract every scene in scenes/ keeps, so every tool in tools/ can drive it.
//
// The one rule that makes the rest work: render(t) draws the frame for time t from t alone.
// No state carried from the previous frame, no Date.now(), no Math.random() at render time.
// Then a still at t, a recording, a contact sheet and a GPU comparison all agree with what
// the reader sees at t, and any frame can be re-made exactly.

export interface SceneOptions {
  /** phone-sized: fewer effects, smaller buffers */
  small: boolean;
  /** a camera override for close-ups, scene-specific */
  view?: unknown;
  /** whatever load() returned */
  assets: unknown;
}

export interface SceneHandle {
  render(t: number): void;
  resize(width: number, height: number): void;
  dispose(): void;
  /** cheaper look for slow devices */
  lower?(): void;
  /** draw calls, triangles, anything worth printing */
  stats?(): Record<string, unknown>;
  /** named measurements for `anim probe` (foot positions, overlaps, ...) at the last rendered t */
  probe?(name: string): unknown;
}

export interface SceneModule {
  /** seconds in one loop */
  LOOP: number;
  /** seconds per beat, if the scene keeps time to music */
  BEAT?: number;
  /** start times of the sections after the first (seconds); `anim review` shows each change and the loop seam */
  SECTIONS?: number[];
  /** the frame used for the still poster */
  POSTER_T?: number;
  /** fetch models and textures; base is the URL of the scene's assets/ folder */
  load?(base: string): Promise<unknown>;
  create(canvas: HTMLCanvasElement, opts: SceneOptions): SceneHandle;
}

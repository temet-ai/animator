// The stage cover (temet.ai, ask-kit kits post) wired to lib/contract.ts.
// The live copy is site/preview/app/components/stage/ in temet-ai; `anim sync stage-cover`
// copies changes made here back there.
import type { SceneModule } from "../../lib/contract";
import { BEAT, LOOP, POSTER_T, createStage, loadCast } from "./scene";

const scene: SceneModule = {
  LOOP, BEAT, POSTER_T,
  load: (base) => loadCast(base),
  create(canvas, { small, view, assets }) {
    const st = createStage(canvas, { small, view: view as never, cast: assets as never });
    return {
      render: (t) => st.render(t),
      resize: (w, h) => st.resize(w, h),
      dispose: () => st.dispose(),
      lower: () => st.lower(),
      stats: () => st.stats() as unknown as Record<string, unknown>,
      probe: (name) => (name === "feet" ? st.feet() : undefined),
    };
  },
};
export default scene;

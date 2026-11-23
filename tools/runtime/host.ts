// The page every tool opens: it loads one scene and hands it to the tool through window.__anim.
// Query: w, h (CSS px), t (draw that frame and stop), small, view (JSON), live (play in real time).
import type { SceneModule } from "../../lib/contract";

export async function host(S: SceneModule) {
  const q = new URLSearchParams(location.search);
  const w = Number(q.get("w") || 1280), h = Number(q.get("h") || 720);
  const c = document.createElement("canvas");
  c.style.width = w + "px"; c.style.height = h + "px"; c.style.display = "block";
  document.body.style.margin = "0"; document.body.style.background = "#000";
  document.body.appendChild(c);
  const assets = S.load ? await S.load("./assets/") : undefined;
  const view = q.get("view") ? JSON.parse(q.get("view")!) : undefined;
  const handle = S.create(c, { small: q.has("small"), view, assets });
  handle.resize(w, h);
  const api = {
    LOOP: S.LOOP, BEAT: S.BEAT, SECTIONS: S.SECTIONS ?? [], POSTER_T: S.POSTER_T ?? 0,
    render: (t: number) => handle.render(t),
    stats: () => handle.stats?.() ?? {},
    probe: (name: string) => handle.probe?.(name),
    renderer: () => {
      const gl = c.getContext("webgl2");
      const e = gl?.getExtension("WEBGL_debug_renderer_info");
      return e ? gl!.getParameter(e.UNMASKED_RENDERER_WEBGL) : "unknown";
    },
  };
  (window as any).__anim = api;
  if (q.has("live")) {
    const t0 = performance.now(), from = Number(q.get("t") ?? api.POSTER_T);
    const loop = () => { handle.render(from + (performance.now() - t0) / 1000); requestAnimationFrame(loop); };
    loop();
  } else if (q.has("t")) handle.render(Number(q.get("t")));
  (window as any).__ready = true;
}

import { createStage, loadCast, LOOP, BEAT, POSTER_T } from "/mnt/data/projects/temet/temet-ai/.claude/worktrees/post-findings-ask-kit-kits-22-november/site/preview/app/components/stage/scene";
const q = new URLSearchParams(location.search);
const w = Number(q.get("w") || 1280), h = Number(q.get("h") || 720);
const c = document.createElement("canvas");
c.style.width = w + "px"; c.style.height = h + "px";
document.body.style.margin = "0"; document.body.appendChild(c);
const view = q.get("view") ? JSON.parse(q.get("view")!) : undefined;
const cast = await loadCast("./");
const st = createStage(c, { small: q.has("small"), view, cast });
st.resize(w, h);
(window as any).__stage = st; (window as any).__LOOP = LOOP; (window as any).__BEAT = BEAT;
(window as any).__render = (t: number) => st.render(t);
if (q.has("rec")) { (window as any).__done = true; }
else if (q.has("t")) { st.render(Number(q.get("t"))); (window as any).__done = true; }
else { const t0 = performance.now(); const start = q.has("from") ? Number(q.get("from")) : POSTER_T;
  const loop = () => { st.render(start + (performance.now() - t0) / 1000); requestAnimationFrame(loop); }; loop(); }

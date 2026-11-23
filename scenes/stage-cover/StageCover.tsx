"use client";

import { useEffect, useRef, useState } from "react";

// The animated cover of a post (front matter `cover: stage`): a round stage with figures walking
// in time, drawn with three.js. The post's `image` is its still frame, shown in plain markup until
// the scene has drawn its first frame, and kept when the scene cannot or should not run: without
// WebGL, and with reduced motion until the reader presses Play.
//
// three.js is loaded only when the cover comes near the screen, so it costs the page nothing
// before then. The scene draws only while the cover is on screen, the tab is visible and it is
// not paused. `?stage-t=<seconds>` draws one fixed frame and stays still, for screenshots.

type Status = "poster" | "loading" | "live" | "static";

export function StageCover({
  poster,
  posterSmall,
  alt,
}: {
  poster: string;
  posterSmall?: string;
  alt: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("poster");
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false);
  const playingRef = useRef(true);
  const wake = useRef<() => void>(() => {});

  // reduced motion: start paused on the still frame; Play starts the scene
  useEffect(() => {
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    if (!webgl()) {
      setStatus("static");
      return;
    }
    if (reduce) {
      playingRef.current = false;
      setPlaying(false);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const el = box.current;
    const cv = canvas.current;
    if (!el || !cv) return;
    const fixed = new URLSearchParams(location.search).get("stage-t");
    let disposed = false;
    let handle: import("./stage/scene").StageHandle | undefined;
    let raf = 0;
    let onScreen = false;
    let t = 0;
    let last = 0;
    let firstFrame = false;
    let lowered = false;
    const slow: number[] = [];

    const visible = () => document.visibilityState === "visible";
    const shouldRun = () =>
      !!handle && fixed === null && playingRef.current && onScreen && visible();

    const frame = (now: number) => {
      raf = 0;
      if (!handle || !shouldRun()) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      // a device that cannot hold 30 fps over the first 90 frames gets the cheaper look
      if (dt > 0 && !lowered) {
        slow.push(dt);
        if (slow.length === 90) {
          const mean = slow.reduce((a, b) => a + b, 0) / slow.length;
          if (mean > 1 / 30) handle.lower();
          lowered = true;
        }
      }
      t += dt;
      handle.render(t);
      raf = requestAnimationFrame(frame);
    };
    const kick = () => {
      if (!raf && shouldRun()) {
        last = 0;
        raf = requestAnimationFrame(frame);
      }
    };
    wake.current = kick;

    const load = async () => {
      if (handle || disposed) return;
      setStatus("loading");
      try {
        const mod = await import("./stage/scene");
        if (disposed) return;
        const small = window.matchMedia(
          "(max-width: 700px), (pointer: coarse)",
        ).matches;
        const cast = await mod.loadCast("/assets/stage/");
        if (disposed) return;
        handle = mod.createStage(cv, { small, cast });
        const r = el.getBoundingClientRect();
        handle.resize(Math.max(1, r.width), Math.max(1, r.height));
        t = fixed !== null ? Number(fixed) : mod.POSTER_T;
        handle.render(t);
        if (!firstFrame) {
          firstFrame = true;
          setStatus("live");
          el.dataset.stage = "live";
        }
        kick();
      } catch {
        setStatus("static");
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        onScreen = entries.some((e) => e.isIntersecting);
        if (onScreen && !handle && playingRef.current) void load();
        kick();
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);

    const ro = new ResizeObserver(() => {
      if (!handle) return;
      const r = el.getBoundingClientRect();
      handle.resize(Math.max(1, r.width), Math.max(1, r.height));
      if (!raf) handle.render(t);
    });
    ro.observe(el);

    const onVis = () => kick();
    document.addEventListener("visibilitychange", onVis);

    // Play from the poster (reduced motion) loads the scene on demand
    const play = () => {
      if (!handle) void load();
      kick();
    };
    wake.current = play;

    return () => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
      handle?.dispose();
    };
  }, [ready]);

  const toggle = () => {
    const next = !playingRef.current;
    playingRef.current = next;
    setPlaying(next);
    if (next) wake.current();
  };

  return (
    <figure className="stage-cover" ref={box} data-status={status}>
      <picture>
        {posterSmall ? (
          <source media="(max-width: 700px)" srcSet={posterSmall} />
        ) : null}
        <img
          className="stage-cover-poster"
          src={poster}
          alt={alt}
          decoding="async"
          fetchPriority="high"
        />
      </picture>
      <canvas ref={canvas} className="stage-cover-canvas" aria-hidden="true" />
      {status !== "static" ? (
        <button
          type="button"
          className="stage-cover-toggle"
          onClick={toggle}
          aria-pressed={!playing}
        >
          {playing ? "Pause" : "Play"}
        </button>
      ) : null}
    </figure>
  );
}

function webgl() {
  try {
    const c = document.createElement("canvas");
    return !!c.getContext("webgl2"); // three.js has needed WebGL 2 since r163
  } catch {
    return false;
  }
}

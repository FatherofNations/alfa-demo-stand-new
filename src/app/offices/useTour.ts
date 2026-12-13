import { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/basePath";
import { reducedMotion } from "@/components/motion/reducedMotion";
import { playFilm, type Control, type Events, type Phase } from "./flight";
import { phoneMedia, stops, tripDuration, type Stop } from "./path";
import { createScene } from "./scene";
import { filmSnow } from "./filmSnow";

type Mode = "loading" | "3d" | "static" | "film";
type View = { target: Stop; phase: Phase };

export function useTour(initial: Stop, auto: boolean) {
  const [mode, setMode] = useState<Mode>("loading");
  const [view, setView] = useState<View>({ target: initial, phase: "idle" });
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const weather = useRef<HTMLCanvasElement>(null);
  const engine = useRef<Control | null>(null);
  const slider = useRef<HTMLInputElement>(null);
  const delayed = useRef(0);
  const trip = useRef(auto);
  const current = useRef(initial);

  function cancelTrip() {
    trip.current = false;
    window.clearTimeout(delayed.current);
  }
  function change(phase: Phase, target: Stop) {
    current.current = target;
    setView({ phase, target });
    if (phase === "idle") history.replaceState(history.state, "", "#" + target);
  }
  function go(target: Stop) {
    cancelTrip();
    if (engine.current) engine.current.go(target);
    else if (mode === "static") change("idle", target);
  }

  useEffect(() => {
    const abort = new AbortController();
    const film = video.current!;
    let disposed = false;
    const portrait = window.matchMedia(phoneMedia);
    const timeout = window.setTimeout(fallback, 5000);
    const events: Events = {
      onState: change,
      onPosition(value) {
        if (slider.current) slider.current.value = String(Math.round(value * 1000));
      },
      onError: fallback,
    };

    function attach(control: Control, render: "3d" | "film") {
      engine.current = control;
      setMode(render);
      if (trip.current) {
        delayed.current = window.setTimeout(
          () => {
            trip.current = false;
            control.go(initial === "small" ? "large" : "small");
          },
          reducedMotion() ? 0 : 850,
        );
      }
    }

    function still() {
      window.clearTimeout(delayed.current);
      engine.current?.destroy();
      engine.current = null;
      setMode("static");
      setView({ target: current.current, phase: "idle" });
    }

    function filmUnavailable() {
      still();
      if (trip.current) {
        trip.current = false;
        change("idle", initial === "small" ? "large" : "small");
      }
    }

    function filmReady() {
      if (disposed || engine.current) return;
      // Keep the correct still on screen until the first seek completes.
      const wanted = (stops[current.current] * tripDuration) / 1000;
      if (Math.abs(film.currentTime - wanted) > 0.024) {
        film.currentTime = wanted;
        return;
      }
      if (!film.seeking) {
        const snow = weather.current ? filmSnow(weather.current, portrait.matches) : undefined;
        attach(playFilm(film, current.current, { ...events, onError: filmUnavailable }, snow), "film");
      }
    }

    function loadFilm() {
      if (reducedMotion()) return filmUnavailable();
      still();
      film.src = asset(portrait.matches ? "/offices/flight-phone.mp4" : "/offices/flight.mp4");
      film.preload = "auto";
      film.load();
    }

    function fallback() {
      if (disposed || abort.signal.aborted) return;
      window.clearTimeout(timeout);
      abort.abort();
      film.addEventListener("loadeddata", filmReady);
      film.addEventListener("seeked", filmReady);
      film.addEventListener("error", filmUnavailable);
      portrait.addEventListener("change", loadFilm);
      loadFilm();
    }

    createScene(canvas.current!, initial, events, abort.signal)
      .then((result) => {
        window.clearTimeout(timeout);
        if (!result || abort.signal.aborted) {
          result?.destroy();
          return;
        }
        attach(result, "3d");
      })
      .catch((error) => {
        if (abort.signal.aborted) return;
        console.warn("WebGL недоступен, включаем запись пролёта", error);
        fallback();
      });

    return () => {
      disposed = true;
      abort.abort();
      window.clearTimeout(timeout);
      window.clearTimeout(delayed.current);
      engine.current?.destroy();
      engine.current = null;
      film.removeEventListener("loadeddata", filmReady);
      film.removeEventListener("seeked", filmReady);
      film.removeEventListener("error", filmUnavailable);
      portrait.removeEventListener("change", loadFilm);
      if (film.hasAttribute("src")) {
        film.removeAttribute("src");
        film.load();
      }
    };
  }, [initial]);

  return { mode, view, canvas, video, weather, engine, slider, go, cancelTrip };
}

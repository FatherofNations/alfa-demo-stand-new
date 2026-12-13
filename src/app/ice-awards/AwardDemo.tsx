"use client";

import dynamic from "next/dynamic";
import { Component, useEffect, useSyncExternalStore } from "react";
import { asset } from "@/lib/basePath";
import { Final } from "@/components/screens/Final/Final";
import { IceDemo, show, type GameProps } from "../ice/IceDemo";
import styles from "../ice-3d/game.module.css";

const Game = dynamic(() => import("./Game"), {
  ssr: false,
  loading: () => (
    <p className={styles.loading} role="status">
      Загружаем лёд…
    </p>
  ),
});

// Include the lazy chunk, texture downloads, model and first WebGL render in one deadline.
export class GameBoundary extends Component<GameProps & { kind: "cup" | "compass"; melting?: boolean }> {
  state = { fallback: false };
  timer?: number;
  deadline = 0;

  static getDerivedStateFromError() {
    return { fallback: true };
  }

  componentDidMount() {
    this.deadline = performance.now() + 5000;
    this.timer = window.setTimeout(this.fail, 5000);
  }

  componentWillUnmount() {
    window.clearTimeout(this.timer);
  }

  fail = () => {
    window.clearTimeout(this.timer);
    this.setState({ fallback: true });
  };

  ready = () => {
    window.clearTimeout(this.timer);
    if (performance.now() > this.deadline) this.fail();
  };

  render() {
    if (this.state.fallback)
      return <Final onHome={() => (this.props.onPreviewNext ? location.assign(asset("/")) : show())} />;
    return <Game {...this.props} onReady={this.ready} onFailure={this.fail} />;
  }
}

function Preload() {
  useEffect(() => {
    const fromLarge = location.hash === "#large";
    void import("./Game").then(({ preload }) => preload(fromLarge)).catch(() => undefined);
  }, []);
  return null;
}

function subscribe(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}
function Selection({ from }: GameProps) {
  const hash = useSyncExternalStore(
    subscribe,
    () => location.hash,
    () => "",
  );
  const selected = hash.split("/")[2];
  const kind =
    selected === "melt"
      ? "cup"
      : selected === "cup" || selected === "compass"
        ? selected
        : from === "large"
          ? "cup"
          : "compass";
  return <GameBoundary key={selected || kind} kind={kind} melting={selected === "melt"} from={from} />;
}
export function AwardDemo() {
  return (
    <div data-portrait-preview>
      <IceDemo Game={Selection} preload={<Preload />} />
    </div>
  );
}

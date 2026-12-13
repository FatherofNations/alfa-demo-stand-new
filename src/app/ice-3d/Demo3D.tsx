"use client";

import dynamic from "next/dynamic";
import { Component, useEffect } from "react";
import { asset } from "@/lib/basePath";
import { Final } from "@/components/screens/Final/Final";
import { IceDemo, show, type GameProps } from "../ice/IceDemo";
import styles from "./game.module.css";

const Game = dynamic(() => import("./Game"), {
  ssr: false,
  loading: () => (
    <p className={styles.loading} role="status">
      Загружаем лёд…
    </p>
  ),
});

// Include the lazy chunk, texture downloads, model and first WebGL render in one deadline.
export class GameBoundary extends Component<GameProps> {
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
    void import("./Game").then(({ preload }) => preload()).catch(() => undefined);
  }, []);
  return null;
}

export function Demo3D() {
  return (
    <div data-portrait-preview>
      <IceDemo Game={GameBoundary} preload={<Preload />} />
    </div>
  );
}

"use client";
import dynamic from "next/dynamic";
import { useEffect, useSyncExternalStore } from "react";
import { Welcome } from "@/components/screens/Welcome/Welcome";
import { PlayerStrip } from "@/components/screens/PlayerStrip/PlayerStrip";
import { segments } from "../ice/IceDemo";
import { Poster } from "./Poster";

// Start the optional chunk while the user is still on the dashboard.
function WarmOffice() {
  useEffect(() => {
    void import("./Tour").catch(() => undefined);
  }, []);
  return null;
}
const Tour = dynamic(() => import("./Tour"), {
  ssr: false,
  loading: () => {
    const id = typeof window === "undefined" ? "" : window.location.hash.slice(1).split("/")[0];
    return <Poster stop={id === "small" || id === "large" ? id : "street"} />;
  },
});
function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
function route() {
  return window.location.hash;
}
function go(address: string) {
  window.location.hash = address;
}

function PageState() {
  const hash = useSyncExternalStore(subscribe, route, () => null);
  if (hash === null) return <Poster stop={null} />;
  const [id, mode] = hash.slice(1).split("/");
  if (id === "start") return <Welcome viewed={new Set()} onSelect={(id) => go(id + "/dashboard")} />;
  if ((id === "small" || id === "large") && mode === "dashboard") {
    return (
      <>
        <PlayerStrip
          key={id}
          index={0}
          scenario={segments[id]}
          hasContinuation
          onNext={() => go(id + "/trip")}
          onRestart={() => go("start")}
          onPrev={() => go("start")}
        />
        <WarmOffice />
      </>
    );
  }
  const location = id === "small" || id === "large" ? id : "street";
  return <Tour key={hash} initial={location} auto={location !== "street" && mode === "trip"} />;
}

export function OfficeDemo() {
  return (
    <div data-portrait-preview>
      <PageState />
    </div>
  );
}

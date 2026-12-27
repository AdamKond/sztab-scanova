"use client";

// Wspólna tablica dwóch osób: co 20 s (gdy karta jest widoczna) odświeżamy dane
// z serwera, żeby zmiany drugiej osoby pojawiały się same, bez F5.
// Odświeżanie wstrzymujemy, gdy ktoś właśnie pisze (fokus w polu formularza),
// żeby nie wyrwać mu tekstu spod rąk.

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function LiveRefresh({ everyMs = 20_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      const el = document.activeElement;
      if (el && (el.tagName === "TEXTAREA" || el.tagName === "INPUT" || el.tagName === "SELECT")) return;
      router.refresh();
    };
    const id = window.setInterval(tick, everyMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [router, everyMs]);
  return null;
}

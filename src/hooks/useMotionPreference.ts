import { useEffect, useLayoutEffect, useState } from "react";

const key = "ff14-raid-portal-motion";
const eventName = "raid-portal-motion";
let sessionPreference: boolean | undefined;
export const motionMedia = "(prefers-reduced-motion: reduce)";

function savedPreference() {
  try { return sessionPreference ?? (localStorage.getItem(key) === "reduce"); } catch { return sessionPreference ?? false; }
}
export function prefersReducedMotion() {
  return typeof window !== "undefined" && (savedPreference() || window.matchMedia(motionMedia).matches);
}
export function useReducedMotion() {
  const [reduced, setReduced] = useState(prefersReducedMotion);
  useEffect(() => {
    const mq = window.matchMedia(motionMedia);
    const update = () => setReduced(prefersReducedMotion());
    mq.addEventListener("change", update);
    window.addEventListener(eventName, update);
    window.addEventListener("storage", update);
    update();
    return () => { mq.removeEventListener("change", update); window.removeEventListener(eventName, update); window.removeEventListener("storage", update); };
  }, []);
  return reduced;
}
export function useMotionPreference() {
  const [explicit, setExplicit] = useState(savedPreference);
  const reduced = useReducedMotion();
  useLayoutEffect(() => {
    document.documentElement.dataset.motion = reduced ? "reduce" : "normal";
  }, [reduced]);
  useEffect(() => {
    const update = () => setExplicit(savedPreference());
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  const toggleMotion = () => {
    const next = !explicit;
    sessionPreference = undefined;
    try { localStorage.setItem(key, next ? "reduce" : "system"); } catch { sessionPreference = next; }
    setExplicit(next);
    document.documentElement.dataset.motion = next || window.matchMedia(motionMedia).matches ? "reduce" : "normal";
    window.dispatchEvent(new Event(eventName));
  };
  return { reduced, explicit, toggleMotion };
}

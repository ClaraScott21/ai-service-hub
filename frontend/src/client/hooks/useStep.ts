import { useCallback, useEffect, useState } from "react";
import { STEP_IDS, type StepId } from "../lib/taskStatus";

function readStep(): StepId {
  const id = window.location.hash.slice(1);
  return STEP_IDS.find((step) => step === id) ?? "create";
}

/** The step on screen. It is in the URL, so refresh and the browser's Back button work. */
export function useStep(): [StepId, (step: StepId) => void] {
  const [step, setStep] = useState(readStep);
  useEffect(() => {
    const update = () => setStep(readStep());
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  useEffect(() => {
    // The braces matter: new browsers return a Promise here, and React would call it.
    window.scrollTo(0, 0);
  }, [step]);
  const openStep = useCallback((next: StepId) => {
    window.location.hash = next;
  }, []);
  return [step, openStep];
}

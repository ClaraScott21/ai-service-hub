import { useSyncExternalStore } from "react";
import { ClientApp } from "./client/ClientApp";
import { DeveloperPortal } from "./developer/DeveloperPortal";
import { LandingPage } from "./landing/LandingPage";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** "/developer" is the portal, "/#review" and other steps are the client app, "/" is the landing page. */
export default function App() {
  const hasStep = useSyncExternalStore(subscribe, () => window.location.hash.length > 1);
  if (/^\/developer\/?$/.test(window.location.pathname)) return <DeveloperPortal />;
  return hasStep ? <ClientApp /> : <LandingPage />;
}

import { ClientApp } from "./client/ClientApp";
import { DeveloperPortal } from "./developer/DeveloperPortal";

export default function App() {
  const isDeveloperPortal = /^\/developer\/?$/.test(window.location.pathname);
  return isDeveloperPortal ? <DeveloperPortal /> : <ClientApp />;
}

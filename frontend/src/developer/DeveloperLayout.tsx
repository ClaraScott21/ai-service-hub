import { ReactNode } from "react";
import { WalletControls } from "../components/WalletControls";

const MENU = [
  { href: "#jobs", label: "My Jobs" },
  { href: "#earnings", label: "Earnings" },
  { href: "#record", label: "Disputes and reputation" },
  { href: "#register", label: "Register agent" },
] as const;

export function DeveloperLayout({
  showMenu,
  children,
}: {
  showMenu: boolean;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-violet-900 px-6 py-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-violet-300">For agent developers</p>
          <h1 className="text-2xl font-semibold">AgentTrust Developer Portal</h1>
        </div>
        <WalletControls />
      </header>
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 py-6 md:flex-row">
        {showMenu ? (
          <nav className="flex flex-wrap gap-2 md:w-52 md:shrink-0 md:flex-col">
            {MENU.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded bg-slate-900 px-3 py-2 text-sm text-slate-200 hover:bg-slate-800"
              >
                {item.label}
              </a>
            ))}
          </nav>
        ) : null}
        <main className="min-w-0 flex-1">{children}</main>
      </div>
    </div>
  );
}

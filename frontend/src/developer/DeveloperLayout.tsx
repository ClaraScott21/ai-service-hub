import type { ReactNode } from "react";
import { KlerafiLogo } from "../components/KlerafiLogo";
import { WalletControls } from "../components/WalletControls";
import { TABS, type TabId } from "./useHashRoute";

export function DeveloperLayout({
  activeTab,
  children,
}: {
  /** Null hides the tabs, for example before a wallet is connected. */
  activeTab: TabId | null;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-800 bg-slate-950/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <KlerafiLogo className="h-12 w-12 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-widest text-cyan-300">Klerafi</p>
              <h1 className="text-xl font-semibold">Developer Portal</h1>
            </div>
          </div>
          <WalletControls />
        </div>
      </header>
      <div className="mx-auto max-w-6xl gap-8 px-4 py-6 sm:px-6 md:flex">
        {activeTab ? (
          <nav
            aria-label="Developer portal"
            className="mb-6 flex flex-wrap gap-1 border-b border-slate-800 pb-3 md:mb-0 md:border-0 md:pb-0 md:w-48 md:shrink-0 md:flex-col"
          >
            {TABS.map((tab) => (
              <a
                key={tab.id}
                href={`#${tab.id}`}
                aria-current={tab.id === activeTab ? "page" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2.5 text-sm ${
                  tab.id === activeTab
                    ? "bg-slate-800 font-medium text-slate-50"
                    : "text-slate-300 hover:bg-slate-900"
                }`}
              >
                {tab.label}
              </a>
            ))}
          </nav>
        ) : null}
        <main className="min-w-0 flex-1 space-y-5">{children}</main>
      </div>
    </div>
  );
}

import { useMemo, useState } from "react";
import { HomePage } from "./pages/HomePage";
import { IdeasPage } from "./pages/IdeasPage";
import { YouTubePage } from "./pages/YouTubePage";

type ActiveView = "pipeline" | "ideas" | "youtube";

const viewConfig: Record<
  ActiveView,
  {
    label: string;
    shortLabel: string;
    description: string;
    quickActionLabel: string;
    quickActionView: ActiveView;
  }
> = {
  youtube: {
    label: "Youtube workspace",
    shortLabel: "YT",
    description: "Curar referencias y selecciones manuales",
    quickActionLabel: "Ir al pipeline",
    quickActionView: "pipeline",
  },
  pipeline: {
    label: "Pipeline",
    shortLabel: "PL",
    description: "Ejecutar y monitorear briefs",
    quickActionLabel: "Buscar en Youtube",
    quickActionView: "youtube",
  },
  ideas: {
    label: "Ideas",
    shortLabel: "ID",
    description: "Catalogo y detalle",
    quickActionLabel: "Panel pipeline",
    quickActionView: "pipeline",
  },
};

function App() {
  const [activeView, setActiveView] = useState<ActiveView>("youtube");
  const [pendingSelectionId, setPendingSelectionId] = useState<number | null>(null);

  const navItems = useMemo(
    () => [
      { key: "youtube" as const, icon: "▶" },
      { key: "pipeline" as const, icon: "⚙" },
      { key: "ideas" as const, icon: "💡" },
    ],
    []
  );

  const handleGoToPipeline = (selectionId?: number) => {
    setActiveView("pipeline");
    setPendingSelectionId(selectionId ?? null);
  };

  const getNavClasses = (view: ActiveView) => {
    const base = "btn-ghost text-sm";
    const isActive = activeView === view;
    return `${base} ${
      isActive
        ? "border-white/30 bg-white/5 text-white"
        : "text-slate-400 hover:text-white"
    }`;
  };

  const quickAction = viewConfig[activeView];

  return (
    <>
      <nav className="sticky top-0 z-10 border-b border-white/5 bg-background/90 backdrop-blur">
        <div className="mx-auto grid w-full max-w-content-xl grid-cols-[auto_1fr_auto] items-center gap-4 px-6 py-4 lg:px-8 2xl:max-w-content-2xl 2xl:px-12">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-slate-500">
              Trends cockpit
            </p>
            <p className="text-sm text-slate-200">{viewConfig[activeView].description}</p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`gap-2 ${getNavClasses(item.key)}`}
                onClick={() =>
                  item.key === "pipeline" ? handleGoToPipeline() : setActiveView(item.key)
                }
                aria-pressed={activeView === item.key}
              >
                <span aria-hidden className="text-base">
                  {item.icon}
                </span>
                <span className="text-xs font-semibold uppercase text-slate-400 md:hidden">
                  {viewConfig[item.key].shortLabel}
                </span>
                <span className="hidden text-sm md:inline">{viewConfig[item.key].label}</span>
              </button>
            ))}
          </div>
          <div className="flex items-center justify-end">
            <button
              type="button"
              className="btn-secondary hidden sm:inline-flex"
              onClick={() =>
                quickAction.quickActionView === "pipeline"
                  ? handleGoToPipeline()
                  : setActiveView(quickAction.quickActionView)
              }
            >
              {quickAction.quickActionLabel}
            </button>
          </div>
        </div>
      </nav>
      {activeView === "pipeline" && (
        <HomePage
          onNavigateToYoutube={() => setActiveView("youtube")}
          initialSelectionId={pendingSelectionId}
          onSelectionApplied={() => setPendingSelectionId(null)}
        />
      )}
      {activeView === "ideas" && <IdeasPage />}
      {activeView === "youtube" && (
        <YouTubePage onNavigateToPipeline={handleGoToPipeline} />
      )}
    </>
  );
}

export default App;

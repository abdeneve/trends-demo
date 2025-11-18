import { useCallback, useMemo } from "react";
import { ExecutionForm } from "../components/ExecutionForm";
import { ExecutionList } from "../components/ExecutionList";
import { BriefView } from "../components/BriefView";
import { useExecutions } from "../state/useExecutions";
import { RunExecutionRequest } from "../types/execution";

interface HomePageProps {
  onNavigateToYoutube?: () => void;
  initialSelectionId?: number | null;
  onSelectionApplied?: () => void;
}

export function HomePage({
  onNavigateToYoutube,
  initialSelectionId,
  onSelectionApplied,
}: HomePageProps) {
  const { executions, latest, loading, error, runExecution, refreshExecutions } =
    useExecutions();

  const handleSubmit = useCallback(
    async (payload: RunExecutionRequest) => {
      try {
        await runExecution(payload);
      } catch {
        // Error state is managed inside the hook
      }
    },
    [runExecution]
  );

  const lastExecution = executions[0] ?? null;
  const runningCount = executions.filter((execution) => execution.status === "running").length;
  const avgDuration = useMemo(() => {
    const durations = executions
      .filter((execution) => execution.started_at && execution.finished_at)
      .map((execution) => {
        const diff =
          new Date(execution.finished_at as string).getTime() -
          new Date(execution.started_at as string).getTime();
        return diff / 60000;
      })
      .filter((value) => Number.isFinite(value) && value > 0);
    if (durations.length === 0) {
      return "-";
    }
    const sum = durations.reduce((acc, value) => acc + value, 0);
    return `${(sum / durations.length).toFixed(1)}m`;
  }, [executions]);

  const heroCards = [
    {
      label: "Ultimo brief",
      value: lastExecution ? `#${lastExecution.id}` : "Sin datos",
      helper: lastExecution ? lastExecution.topic : "Aun no ejecutas el pipeline",
    },
    {
      label: "Estado API",
      value: error ? "Degradado" : "Operativo",
      helper: error ?? "Listo para procesar selecciones",
    },
    {
      label: "Duracion promedio",
      value: avgDuration,
      helper: runningCount > 0 ? `${runningCount} en curso` : "Sin ejecuciones activas",
    },
  ];

  const quickActions = [
    {
      label: "Abrir Markdown",
      href: latest?.markdown_path || undefined,
    },
    {
      label: "Descargar CSV",
      href: latest?.csv_path || undefined,
    },
  ];

  return (
    <div className="page-shell flex flex-col gap-8">
      <section className="layout-grid items-start gap-6">
        <div className="col-span-12 space-y-3 lg:col-span-7">
          <p className="text-sm uppercase tracking-[0.2em] text-accent">Pipeline</p>
          <h1 className="text-4xl font-semibold text-white">Trends Orchestrator</h1>
          <p className="text-base text-slate-300">
            Ejecuta y monitorea briefs sin abandonar el viewport. Conecta selecciones manuales, valida
            senales y exporta resultados sin perder de vista el historial.
          </p>
        </div>
        <div className="col-span-12 grid gap-4 sm:grid-cols-2 lg:col-span-5">
          {heroCards.map((card) => (
            <div key={card.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                {card.label}
              </p>
              <p className="text-3xl font-semibold text-white">{card.value}</p>
              <p className="text-xs text-slate-400">{card.helper}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="layout-grid items-start gap-6">
        <div className="col-span-12 lg:col-span-7">
          <ExecutionForm
            loading={loading}
            onSubmit={handleSubmit}
            onNavigateToYoutube={onNavigateToYoutube}
            initialSelectionId={initialSelectionId}
            onSelectionApplied={onSelectionApplied}
          />
        </div>
        <div className="col-span-12 lg:col-span-5">
          <BriefView
            brief={latest?.brief ?? null}
            markdownPath={latest?.markdown_path}
            csvPath={latest?.csv_path}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
          {error}
        </p>
      )}

      <div className="layout-grid items-start gap-6">
        <div className="col-span-12 xl:col-span-8">
          <ExecutionList
            executions={executions}
            loading={loading}
            onRefresh={refreshExecutions}
            latest={latest}
          />
        </div>
        <div className="col-span-12 hidden xl:block xl:col-span-4">
          <section className="glass-panel dense sticky top-32 space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-white">Acciones rapidas</h3>
              <p className="muted-text">Mantene a mano las exportaciones del ultimo brief.</p>
            </div>
            <div className="flex flex-col gap-3">
              {quickActions.map((action) => (
                <a
                  key={action.label}
                  href={action.href}
                  target="_blank"
                  rel="noreferrer"
                  className={`btn-secondary ${action.href ? "" : "pointer-events-none opacity-40"}`}
                >
                  {action.label}
                </a>
              ))}
              <button type="button" onClick={refreshExecutions} className="btn-primary">
                Refrescar historial
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}


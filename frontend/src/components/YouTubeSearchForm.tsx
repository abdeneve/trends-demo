import { FormEvent } from "react";
import { SearchFilters } from "../state/useYoutubeSearch";
import { YouTubeOrder } from "../types/youtube";

const ORDER_OPTIONS: { value: YouTubeOrder; label: string }[] = [
  { value: "relevance", label: "Relevancia" },
  { value: "date", label: "Fecha" },
  { value: "viewCount", label: "Vistas" },
];

const RESULT_OPTIONS = [6, 12, 24];

const LANGUAGE_OPTIONS = [
  { value: "", label: "Cualquiera" },
  { value: "es", label: "Espanol" },
  { value: "en", label: "Ingles" },
  { value: "pt", label: "Portugues" },
];

interface YouTubeSearchFormProps {
  values: SearchFilters;
  onChange: (values: SearchFilters) => void;
  onSubmit: () => Promise<void> | void;
  loading: boolean;
}

export function YouTubeSearchForm({ values, onChange, onSubmit, loading }: YouTubeSearchFormProps) {
  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!values.topic.trim()) {
      return;
    }
    onSubmit();
  };

  const handleFieldChange = (field: keyof SearchFilters, value: string | number | undefined) => {
    onChange({ ...values, [field]: value });
  };

  const inputClasses =
    "rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm text-white placeholder:text-slate-500 focus:border-accent focus:outline-none";
  const labelClasses = "text-xs font-semibold uppercase tracking-wide text-slate-400";

  return (
    <form className="layout-grid items-start gap-6" onSubmit={handleSubmit}>
      <div className="col-span-12 space-y-4 lg:col-span-8">
        <div className="layout-grid-tight">
          <div className="col-span-12 flex flex-col gap-2 lg:col-span-8">
            <label className={labelClasses} htmlFor="yt-topic">
              Tema o query
            </label>
            <input
              id="yt-topic"
              value={values.topic}
              onChange={(event) => handleFieldChange("topic", event.target.value)}
              placeholder="Ej. herramientas AI para disenadores"
              required
              className={inputClasses}
            />
          </div>
          <div className="col-span-6 flex flex-col gap-2 lg:col-span-4">
            <label className={labelClasses} htmlFor="yt-max-results">
              Max. resultados
            </label>
            <select
              id="yt-max-results"
              value={values.max_results}
              onChange={(event) => handleFieldChange("max_results", Number(event.target.value))}
              className={inputClasses}
            >
              {RESULT_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap justify-end gap-3">
          <button type="submit" disabled={loading} className="btn-primary">
            {loading ? "Buscando..." : "Buscar videos"}
          </button>
        </div>
      </div>
      <div className="col-span-12 space-y-4 rounded-2xl border border-white/10 bg-white/5 p-4 lg:col-span-4">
        <p className="text-xs font-semibold uppercase tracking-[0.4em] text-slate-500">
          Filtros avanzados
        </p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <div className="flex flex-col gap-2">
            <label className={labelClasses} htmlFor="yt-order">
              Orden
            </label>
            <select
              id="yt-order"
              value={values.order}
              onChange={(event) => handleFieldChange("order", event.target.value as YouTubeOrder)}
              className={inputClasses}
            >
              {ORDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-2">
            <label className={labelClasses} htmlFor="yt-language">
              Idioma
            </label>
            <select
              id="yt-language"
              value={values.language ?? ""}
              onChange={(event) =>
                handleFieldChange("language", event.target.value ? event.target.value : undefined)
              }
              className={inputClasses}
            >
              {LANGUAGE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </form>
  );
}

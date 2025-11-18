import { YouTubeVideoResult } from "../types/youtube";

interface YouTubeVideoCardProps {
  video: YouTubeVideoResult;
  selected: boolean;
  onToggle: (video: YouTubeVideoResult) => void;
}

function formatRelativeDate(value?: string | null) {
  if (!value) {
    return "Fecha no disponible";
  }
  const date = new Date(value);
  return new Intl.DateTimeFormat("es", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(date);
}

function formatViews(count?: number | null) {
  if (!count) {
    return "-";
  }
  return new Intl.NumberFormat("es", { notation: "compact" }).format(count);
}

function formatDuration(seconds?: number | null) {
  if (seconds == null) {
    return "";
  }
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${secs.toString().padStart(2, "0")}`;
  }
  return `${minutes}:${secs.toString().padStart(2, "0")}`;
}

export function YouTubeVideoCard({ video, selected, onToggle }: YouTubeVideoCardProps) {
  const duration = formatDuration(video.duration_seconds);
  const stats = [
    { label: "Vistas", value: formatViews(video.view_count) },
    { label: "Publicado", value: formatRelativeDate(video.published_at) },
    { label: "Idioma", value: video.lang?.toUpperCase() ?? "N/D" },
    {
      label: "Relevancia",
      value: video.relevance_score != null ? video.relevance_score.toFixed(2) : "-",
    },
  ];
  const cardClasses = [
    "glass-panel",
    "dense",
    "transition",
    "duration-200",
    "hover:border-accent/60",
    "space-y-5",
    "lg:space-y-0",
    "lg:grid",
    "lg:grid-cols-[220px_1fr]",
    "lg:gap-6",
    selected ? "ring-2 ring-accent/60" : "ring-1 ring-white/5",
  ].join(" ");

  return (
    <article className={cardClasses}>
      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-slate-900/50">
        {video.thumbnail_url ? (
          <img
            src={video.thumbnail_url}
            alt={video.title}
            className="aspect-video w-full object-cover lg:h-full"
            loading="lazy"
          />
        ) : (
          <div className="flex h-48 w-full items-center justify-center text-sm text-slate-400">Sin imagen</div>
        )}
        {duration && (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-2 py-1 text-xs font-semibold text-white">
            {duration}
          </span>
        )}
      </div>
      <div className="flex flex-col gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-white" title={video.title}>
            {video.title}
          </h3>
          <p className="text-xs text-slate-400">{video.channel_title ?? "Canal desconocido"}</p>
        </div>
        {video.description && (
          <p className="max-h-24 overflow-hidden text-sm text-slate-300">{video.description}</p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          {stats.map((stat) => (
            <div
              key={`${video.video_id}-${stat.label}`}
              className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2"
            >
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {stat.label}
              </p>
              <p className="text-sm text-white">{stat.value}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            className={`${selected ? "btn-secondary" : "btn-primary"} flex-1 sm:flex-none`}
            onClick={() => onToggle(video)}
          >
            {selected ? "Quitar" : "Seleccionar"}
          </button>
          <a
            className="btn-ghost flex-1 text-center text-sm sm:flex-none"
            href={video.url}
            target="_blank"
            rel="noreferrer"
          >
            Abrir
          </a>
        </div>
      </div>
    </article>
  );
}

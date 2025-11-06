import { FormEvent, useState } from "react";
import { RunExecutionRequest } from "../types/execution";

interface ExecutionFormProps {
  loading: boolean;
  onSubmit: (payload: RunExecutionRequest) => Promise<void> | void;
}

export function ExecutionForm({ loading, onSubmit }: ExecutionFormProps) {
  const [topic, setTopic] = useState("");
  const [maxResults, setMaxResults] = useState(5);
  const [commentsPerVideo, setCommentsPerVideo] = useState(5);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!topic.trim()) {
      return;
    }
    await onSubmit({
      topic: topic.trim(),
      max_results: maxResults,
      comments_per_video: commentsPerVideo,
      export: true,
    });
  };

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <h2>Nuevo briefing</h2>
      <div className="grid two-columns">
        <div>
          <label htmlFor="topic">Tema</label>
          <input
            id="topic"
            name="topic"
            value={topic}
            onChange={(event) => setTopic(event.target.value)}
            placeholder="Ej. AI para ecommerce"
            required
          />
        </div>
        <div>
          <label htmlFor="maxResults">Videos a analizar</label>
          <input
            id="maxResults"
            name="maxResults"
            type="number"
            min={1}
            max={50}
            value={maxResults}
            onChange={(event) => setMaxResults(Number(event.target.value))}
          />
        </div>
        <div>
          <label htmlFor="commentsPerVideo">Comentarios por video</label>
          <input
            id="commentsPerVideo"
            name="commentsPerVideo"
            type="number"
            min={1}
            max={50}
            value={commentsPerVideo}
            onChange={(event) =>
              setCommentsPerVideo(Number(event.target.value))
            }
          />
        </div>
      </div>
      <div style={{ marginTop: "1.5rem" }}>
        <button type="submit" disabled={loading}>
          {loading ? "Procesando..." : "Generar briefing"}
        </button>
      </div>
    </form>
  );
}


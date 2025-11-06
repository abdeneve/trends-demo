import { useState } from "react";
import { HomePage } from "./pages/HomePage";
import { IdeasPage } from "./pages/IdeasPage";

type ActiveView = "pipeline" | "ideas";

function App() {
  const [activeView, setActiveView] = useState<ActiveView>("pipeline");

  return (
    <>
      <nav className="app-nav">
        <button
          type="button"
          className={activeView === "pipeline" ? "active" : ""}
          onClick={() => setActiveView("pipeline")}
        >
          Pipeline
        </button>
        <button
          type="button"
          className={activeView === "ideas" ? "active" : ""}
          onClick={() => setActiveView("ideas")}
        >
          Ideas
        </button>
      </nav>
      {activeView === "pipeline" ? <HomePage /> : <IdeasPage />}
    </>
  );
}

export default App;

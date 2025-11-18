import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { YouTubePage } from "../pages/YouTubePage";
import {
  createSelection as createSelectionApi,
  searchVideos as searchVideosApi,
} from "../api/youtube";

vi.mock("../api/youtube", () => ({
  searchVideos: vi.fn(),
  createSelection: vi.fn(),
}));

const searchVideos = vi.mocked(searchVideosApi);
const createSelection = vi.mocked(createSelectionApi);

describe("YouTubePage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders empty state before searching", () => {
    render(<YouTubePage />);
    expect(
      screen.getByText(/Busca videos con la API oficial/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Ingresa un tema y ejecuta la busqueda/i)
    ).toBeInTheDocument();
  });

  it("allows selecting videos and saving the selection", async () => {
    searchVideos.mockResolvedValueOnce([
      {
        video_id: "vid1",
        title: "Primer video",
        url: "https://youtube.com/watch?v=vid1",
      },
    ]);
    createSelection.mockResolvedValueOnce({
      id: 42,
      topic: "AI",
      label: null,
      created_at: new Date().toISOString(),
      video_count: 1,
      videos: [
        {
          video_id: "vid1",
          title: "Primer video",
          url: "https://youtube.com/watch?v=vid1",
        },
      ],
    });

    const onNavigate = vi.fn();
    render(<YouTubePage onNavigateToPipeline={onNavigate} />);

    await userEvent.type(
      screen.getByLabelText(/Tema o query/i),
      "herramientas AI"
    );
    await userEvent.click(screen.getByRole("button", { name: /buscar videos/i }));

    expect(searchVideos).toHaveBeenCalledWith(
      expect.objectContaining({ topic: "herramientas AI" })
    );

    expect(await screen.findByText("Primer video")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Seleccionar/i }));

    expect(screen.getByText(/Seleccionados/i)).toBeInTheDocument();
    expect(screen.getAllByText(/1\/24/).length).toBeGreaterThan(0);

    await userEvent.click(
      screen.getByRole("button", { name: /Guardar seleccion/i })
    );

    await waitFor(() => {
      expect(createSelection).toHaveBeenCalled();
    });
    expect(
      await screen.findByText(/Seleccion #42 guardada/i)
    ).toBeInTheDocument();
    const zeroChips = await screen.findAllByText(/0\/24/);
    expect(zeroChips.length).toBeGreaterThan(0);

    await userEvent.click(
      screen.getByRole("button", { name: /Usar en pipeline/i })
    );
    expect(onNavigate).toHaveBeenCalledWith(42);
  });
});

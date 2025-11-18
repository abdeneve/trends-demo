import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";
import { ExecutionForm } from "../components/ExecutionForm";
import {
  getSelection as getSelectionApi,
  listSelections as listSelectionsApi,
} from "../api/youtube";

vi.mock("../api/youtube", () => ({
  listSelections: vi.fn(),
  getSelection: vi.fn(),
}));

const listSelections = vi.mocked(listSelectionsApi);
const getSelection = vi.mocked(getSelectionApi);

describe("ExecutionForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("requires a manual selection before enabling the submit action", async () => {
    const now = new Date().toISOString();
    listSelections.mockResolvedValue([
      { id: 7, topic: "AI ideas", label: null, created_at: now, video_count: 3 },
    ]);
    getSelection.mockResolvedValue({
      id: 7,
      topic: "AI ideas",
      label: null,
      created_at: now,
      video_count: 3,
      videos: [],
    });

    const onSubmit = vi.fn();
    render(<ExecutionForm loading={false} onSubmit={onSubmit} />);

    const submitButton = await screen.findByRole("button", {
      name: /Generar briefing/i,
    });
    expect(submitButton).toBeDisabled();

    const select = await screen.findByLabelText(/Seleccion manual/i);
    const option = await screen.findByRole("option", { name: /#7/i });
    await userEvent.selectOptions(select, option);

    await waitFor(() =>
      expect(
        screen.getByText(/Usando 3 videos de la seleccion/i)
      ).toBeInTheDocument()
    );

    await waitFor(() => expect(submitButton).not.toBeDisabled());
    await userEvent.click(submitButton);

    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ selection_id: 7, max_results: 3 })
      )
    );
  });
});

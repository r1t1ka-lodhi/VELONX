import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import BlogManagement from "@/components/admin/ContentManagement/BlogManagement";
import { secureFetch } from "@/lib/utils/csrf";

vi.mock("@/lib/utils/csrf", () => ({ secureFetch: vi.fn() }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/components/admin/RichTextEditor", () => ({
  default: ({ content, onChange }: { content: string; onChange: (value: string) => void }) => (
    <textarea aria-label="Article content" value={content} onChange={event => onChange(event.target.value)} />
  ),
}));

const draft = {
  id: "draft-id",
  title: "Existing draft",
  content: "<p>Draft content here.</p>",
  imageUrl: "https://example.com/cover.png",
  tags: ["Draft"],
  status: "DRAFT",
  createdAt: "2026-01-01",
};

describe("admin blog saves", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ success: true, data: [draft] })));
    Element.prototype.scrollIntoView = vi.fn();
  });

  afterEach(() => vi.unstubAllGlobals());

  it("sends only one draft save while the request is pending, then resets the form", async () => {
    let finishSave!: (response: Response) => void;
    vi.mocked(secureFetch).mockImplementationOnce(() => new Promise(resolve => { finishSave = resolve; }));
    render(<BlogManagement />);
    await screen.findByRole("button", { name: "Edit Existing draft" });
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "New draft" } });
    fireEvent.change(screen.getByLabelText("Article content"), { target: { value: "<p>New draft content.</p>" } });
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "DRAFT" } });

    const button = screen.getByRole("button", { name: "Save Draft" });
    fireEvent.click(button);
    fireEvent.submit(button.closest("form")!);
    expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
    expect(secureFetch).toHaveBeenCalledTimes(1);
    const [url, options] = vi.mocked(secureFetch).mock.calls[0];
    expect(url).toBe("/api/blog");
    expect(options?.method).toBe("POST");
    expect(JSON.parse(String(options?.body))).toMatchObject({ title: "New draft", status: "DRAFT" });

    await act(async () => finishSave(Response.json({ success: true }, { status: 201 })));
    expect(toast.success).toHaveBeenCalledWith("Draft saved");
    expect(screen.getByLabelText("Title")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Publish Live" })).toBeEnabled();
  });

  it("keeps edits after a failed update and publishes on a successful retry", async () => {
    vi.mocked(secureFetch)
      .mockResolvedValueOnce(Response.json({
        success: false,
        error: { details: { errors: [{ message: "Title must be unique" }] } },
      }, { status: 400 }))
      .mockResolvedValueOnce(Response.json({ success: true }));
    render(<BlogManagement />);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Unsaved new title" } });
    fireEvent.click(await screen.findByRole("button", { name: "Edit Existing draft" }));
    expect(screen.getByLabelText("Title")).toHaveValue(draft.title);
    expect(screen.getByLabelText("Status")).toHaveValue("DRAFT");
    fireEvent.click(screen.getByRole("button", { name: "Remove cover image" }));
    fireEvent.change(screen.getByLabelText("Status"), { target: { value: "PUBLISHED" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish Live" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Title must be unique"));
    const [url, options] = vi.mocked(secureFetch).mock.calls[0];
    expect(url).toBe("/api/blog/draft-id");
    expect(options?.method).toBe("PATCH");
    expect(JSON.parse(String(options?.body))).toMatchObject({ status: "PUBLISHED", imageUrl: null });
    expect(screen.getByLabelText("Title")).toHaveValue(draft.title);
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Published article" } });
    fireEvent.click(screen.getByRole("button", { name: "Publish Live" }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Article published"));
    expect(screen.getByLabelText("Title")).toHaveValue("");
  });
});

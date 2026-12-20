import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import toast from "react-hot-toast";
import { useCommunityPosts } from "@/lib/hooks/useCommunityPosts";
import { useCommunityPostImages } from "@/lib/hooks/useCommunityPostImages";
import { secureFetch } from "@/lib/utils/csrf";

vi.mock("@/lib/utils/csrf", () => ({ secureFetch: vi.fn() }));
vi.mock("react-hot-toast", () => ({ default: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => vi.clearAllMocks());

it("keeps successful image uploads when another attachment fails", async () => {
  vi.mocked(secureFetch)
    .mockResolvedValueOnce(Response.json({ success: true, data: { url: "https://example.com/photo.png" } }))
    .mockResolvedValueOnce(Response.json({ success: false, error: { message: "Upload failed" } }, { status: 500 }));
  const { result } = renderHook(() => useCommunityPostImages());
  const files = [
    new File(["image"], "first.png", { type: "image/png" }),
    new File(["image"], "second.png", { type: "image/png" }),
  ] as unknown as FileList;
  await act(async () => {
    expect(await result.current.uploadImages(files, 0)).toEqual(["https://example.com/photo.png"]);
  });
  expect(secureFetch).toHaveBeenCalledWith("/api/upload", expect.objectContaining({
    method: "POST",
    body: expect.any(FormData),
  }));
  expect(toast.error).toHaveBeenCalledWith("Upload failed");
  expect(result.current.isUploading).toBe(false);
});

it("sends one post while a save is pending and removes the optimistic post after rejection", async () => {
  let finish!: (response: Response) => void;
  vi.mocked(secureFetch).mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  const { result } = renderHook(() => useCommunityPosts({ initialPosts: [] }));
  const data = { content: "My project", visibility: "PUBLIC" as const };
  await act(async () => {
    const first = result.current.createPost(data);
    expect(await result.current.createPost(data)).toBeNull();
    expect(secureFetch).toHaveBeenCalledTimes(1);
    finish(Response.json({ success: false, error: { message: "Please retry" } }, { status: 400 }));
    expect(await first).toBeNull();
  });
  expect(result.current.posts).toHaveLength(0);
  expect(result.current.isCreating).toBe(false);
  expect(toast.error).toHaveBeenCalledWith("Please retry");
});

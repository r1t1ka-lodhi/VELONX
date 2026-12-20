import { afterEach, expect, it, vi } from "vitest";
import { clearCSRFToken, fetchCSRFToken, getCSRFToken, secureFetch } from "@/lib/utils/csrf";

afterEach(() => {
  clearCSRFToken();
  vi.unstubAllGlobals();
});

it("shares token retrieval between a preload and parallel admin writes", async () => {
  const fetchMock = vi.fn(async () => Response.json({ success: true, data: { csrfToken: "shared-token" } }));
  vi.stubGlobal("fetch", fetchMock);

  const [preload, firstSave, secondSave] = await Promise.all([
    fetchCSRFToken(),
    getCSRFToken(),
    secureFetch("/api/blog", { method: "POST" }),
  ]);
  expect(preload).toBe("shared-token");
  expect(firstSave).toBe("shared-token");
  expect(secondSave.ok).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(fetchMock).toHaveBeenNthCalledWith(1, "/api/csrf", expect.objectContaining({ cache: "no-store" }));
  expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/blog", expect.objectContaining({
    headers: { "x-csrf-token": "shared-token" },
  }));
});

it("retries a CSRF rejection once with a refreshed token", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true, data: { csrfToken: "stale" } }))
    .mockResolvedValueOnce(Response.json({ code: "INVALID_CSRF_TOKEN" }, { status: 403 }))
    .mockResolvedValueOnce(Response.json({ success: true, data: { csrfToken: "fresh" } }))
    .mockResolvedValueOnce(Response.json({ success: true }, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  const save = { method: "POST", body: "{}" };
  expect((await secureFetch("/api/user-requests", save)).status).toBe(201);
  expect(fetchMock).toHaveBeenCalledTimes(4);
  expect(fetchMock).toHaveBeenLastCalledWith("/api/user-requests", expect.objectContaining({
    ...save, headers: { "x-csrf-token": "fresh" },
  }));
});

it("preserves a permission rejection without repeating the request", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce(Response.json({ success: true, data: { csrfToken: "valid" } }))
    .mockResolvedValueOnce(Response.json({ error: { message: "Not a group member" } }, { status: 403 }));
  vi.stubGlobal("fetch", fetchMock);

  const response = await secureFetch("/api/community/posts", { method: "POST" });
  expect(response.status).toBe(403);
  expect(await response.json()).toEqual({ error: { message: "Not a group member" } });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});

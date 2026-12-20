import { beforeEach, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/admin/projects/approve/route";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  updateMany: vi.fn(),
  create: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    userRequest: { findUnique: mocks.findUnique },
    $transaction: (callback: (tx: unknown) => Promise<unknown>) => callback({
      userRequest: { updateMany: mocks.updateMany },
      project: { create: mocks.create },
    }),
  },
}));
vi.mock("@/lib/middleware/auth.middleware", () => ({
  requireAuth: vi.fn(async () => ({ user: { role: "ADMIN", id: "admin-id" } })),
}));
vi.mock("@/lib/services/notification.service", () => ({
  notificationService: { createProjectApprovedNotification: mocks.notify },
}));

const request = () => new NextRequest("https://example.com/api/admin/projects/approve", {
  method: "POST",
  body: JSON.stringify({ requestId: "request-id" }),
});

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findUnique.mockResolvedValue({
    userId: "student-id",
    status: "PENDING",
    type: "PROJECT_SUBMISSION",
    reason: JSON.stringify({
      title: "Study planner",
      description: "A weekly planner",
      techStack: ["React"],
      githubUrl: "https://github.com/example/planner",
    }),
  });
});

it("saves the submitted repository URL when approving a project", async () => {
  mocks.updateMany.mockResolvedValue({ count: 1 });
  mocks.create.mockResolvedValue({ id: "project-id", title: "Study planner" });
  const response = await POST(request());
  expect(response.status).toBe(200);
  expect(await response.json()).toMatchObject({ success: true });
  expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({
    data: expect.objectContaining({
      ownerId: "student-id",
      githubUrl: "https://github.com/example/planner",
    }),
  }));
});

it("does not create a second project when another request has already claimed the approval", async () => {
  mocks.updateMany.mockResolvedValue({ count: 0 });
  expect((await POST(request())).status).toBe(409);
  expect(mocks.create).not.toHaveBeenCalled();
  expect(mocks.notify).not.toHaveBeenCalled();
});

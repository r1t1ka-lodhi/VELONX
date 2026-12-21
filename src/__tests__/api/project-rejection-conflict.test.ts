import { Prisma } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, expect, it, vi } from "vitest";
import { PATCH } from "@/app/api/admin/requests/[id]/route";

const mocks = vi.hoisted(() => ({
  findRequest: vi.fn(),
  updateRequest: vi.fn(),
  notify: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    userRequest: { findUnique: mocks.findRequest, update: mocks.updateRequest },
  },
}));
vi.mock("@/lib/middleware/auth.middleware", () => ({
  requireAdmin: async () => ({ user: { id: "admin-id", role: "ADMIN" } }),
}));
vi.mock("@/lib/services/notification.service", () => ({
  notificationService: { createProjectRejectedNotification: mocks.notify },
}));

const pendingRequest = {
  id: "request-id",
  userId: "student-id",
  type: "PROJECT_SUBMISSION",
  status: "PENDING",
  reason: JSON.stringify({ title: "Study planner" }),
};

const rejectProject = () => PATCH(new NextRequest("https://example.com/api/admin/requests/request-id", {
  method: "PATCH",
  body: JSON.stringify({ action: "reject", reason: "Needs more detail" }),
}), { params: Promise.resolve({ id: pendingRequest.id }) });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findRequest.mockResolvedValue(pendingRequest);
});

it("returns a conflict when another admin approves after the rejection reads the request", async () => {
  let status = "PENDING";
  mocks.updateRequest.mockImplementation(async ({ where, data }) => {
    status = "APPROVED";
    if (where.status && where.status !== status) {
      throw new Prisma.PrismaClientKnownRequestError("No matching request", {
        code: "P2025",
        clientVersion: "5.22.0",
      });
    }
    status = data.status;
    return { ...pendingRequest, status };
  });

  const response = await rejectProject();
  expect(response.status).toBe(409);
  expect(status).toBe("APPROVED");
  expect(mocks.notify).not.toHaveBeenCalled();
});

it("rejects and notifies the owner while the request is still pending", async () => {
  mocks.updateRequest.mockResolvedValue({ ...pendingRequest, status: "REJECTED" });
  const response = await rejectProject();
  expect(response.status).toBe(200);
  expect(mocks.updateRequest).toHaveBeenCalledWith(expect.objectContaining({
    where: { id: pendingRequest.id, status: "PENDING" },
  }));
  expect(mocks.notify).toHaveBeenCalledWith(expect.objectContaining({
    ownerId: pendingRequest.userId,
    projectTitle: "Study planner",
  }));
});

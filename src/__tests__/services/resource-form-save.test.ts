import { beforeEach, expect, it, vi } from "vitest";
import { resourceService } from "@/lib/services/resource.service";
import { updateResourceSchema } from "@/lib/validations/resource";

const mocks = vi.hoisted(() => ({
  findUnique: vi.fn(),
  update: vi.fn(),
  invalidate: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: { resource: { findUnique: mocks.findUnique, update: mocks.update } },
}));
vi.mock("@/lib/services/cache.service", () => ({
  cacheService: { invalidate: mocks.invalidate },
  CacheKeys: { resource: { all: () => "resources:*" } },
}));

beforeEach(() => {
  vi.resetAllMocks();
  mocks.findUnique.mockResolvedValue({
    url: "https://example.com/reference",
    pdfUrl: "https://example.com/reference.pdf",
    pdfPublicId: "reference-pdf",
  });
});

it("applies explicit removal of a PDF and image when a reference still has a URL", async () => {
  await resourceService.updateResource("ref-id", updateResourceSchema.parse({
    pdfUrl: null,
    imageUrl: null,
  }));
  expect(mocks.update).toHaveBeenCalledWith({
    where: { id: "ref-id" },
    data: {
      imageUrl: null,
      pdfUrl: null,
      pdfPublicId: null,
      pdfFileName: null,
      pdfFileSize: null,
      pdfUploadedAt: null,
    },
  });
});

it("rejects a save that would leave the reference with no URL or PDF", async () => {
  await expect(resourceService.updateResource("ref-id", { url: null, pdfUrl: null }))
    .rejects.toThrow("Provide a resource URL or upload a PDF");
  expect(mocks.update).not.toHaveBeenCalled();
});

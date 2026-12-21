import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest, NextResponse } from "next/server";
import { GET as listEvents, POST as createEvent } from "@/app/api/events/route";
import { GET as getEvent } from "@/app/api/events/[id]/route";
import { GET as exportEvent } from "@/app/api/events/[id]/export/route";
import EventPage from "@/app/events/[slug]/page";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  requireAuth: vi.fn(),
  requireAdmin: vi.fn(),
  listEvents: vi.fn(),
  getEvent: vi.fn(),
  createEvent: vi.fn(),
  findRegistrations: vi.fn(),
  dispatch: vi.fn(),
}));

vi.mock("@/auth", () => ({ auth: mocks.auth }));
vi.mock("@/lib/middleware/auth.middleware", () => ({
  requireAuth: mocks.requireAuth,
  requireAdmin: mocks.requireAdmin,
}));
vi.mock("@/lib/services/event.service", () => ({
  eventService: {
    listEvents: mocks.listEvents,
    getEventById: mocks.getEvent,
    createEvent: mocks.createEvent,
  },
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { eventAttendee: { findMany: mocks.findRegistrations } },
}));
vi.mock("@/lib/services/instant-email.service", () => ({
  InstantEmailService: { dispatch: mocks.dispatch },
}));
vi.mock("@/app/events/[slug]/EventDetailClient", () => ({
  default: ({ initialEvent }: { initialEvent: { meetingLink: string | null } }) => (
    <div data-meeting-link={initialEvent.meetingLink ?? ""} />
  ),
}));

const meetingLink = "https://meet.example.com/registered-attendees";
const event = {
  id: "event-id",
  slug: "builder-workshop",
  title: "Builder workshop",
  description: "A workshop for student builders",
  date: new Date("2099-07-01T10:00:00Z"),
  type: "WORKSHOP",
  meetingLink,
  attendees: [{ userId: "attendee-id" }],
  _count: { attendees: 1 },
};
const listRequest = new NextRequest("https://example.com/api/events");
const detailRequest = new NextRequest("https://example.com/api/events/builder-workshop");
const detailParams = { params: Promise.resolve({ id: event.slug }) };

beforeEach(() => {
  vi.resetAllMocks();
  const { attendees: _, ...listItem } = event;
  mocks.listEvents.mockResolvedValue({
    events: [listItem],
    pagination: { page: 1, pageSize: 10, totalCount: 1, totalPages: 1 },
  });
  mocks.getEvent.mockResolvedValue(event);
});

describe.each([
  { name: "anonymous visitor", viewer: null, registered: false, canJoin: false },
  { name: "unregistered student", viewer: { id: "visitor-id", role: "STUDENT" }, registered: false, canJoin: false },
  { name: "registered attendee", viewer: { id: "attendee-id", role: "STUDENT" }, registered: true, canJoin: true },
  { name: "admin", viewer: { id: "admin-id", role: "ADMIN" }, registered: false, canJoin: true },
])("event responses for a $name", ({ viewer, registered, canJoin }) => {
  beforeEach(() => {
    const session = viewer ? { user: viewer } : null;
    mocks.auth.mockResolvedValue(session);
    mocks.requireAuth.mockResolvedValue(session ?? NextResponse.json({}, { status: 401 }));
    mocks.findRegistrations.mockResolvedValue(registered ? [{ eventId: event.id }] : []);
  });

  it("applies the same link policy to the list, detail API, and server-rendered page", async () => {
    const [list, detail, page] = await Promise.all([
      listEvents(listRequest),
      getEvent(detailRequest, detailParams),
      EventPage({ params: Promise.resolve({ slug: event.slug }) }),
    ]);
    const expected = { meetingLink: canJoin ? meetingLink : null, isUserRegistered: registered };
    expect((await list.json()).data.events[0]).toMatchObject(expected);
    expect((await detail.json()).data).toMatchObject(expected);
    expect(list.headers.get("Cache-Control")).toBe("private, no-store");
    expect(detail.headers.get("Cache-Control")).toBe("private, no-store");
    const html = renderToStaticMarkup(page);
    expect(html.includes(meetingLink)).toBe(canJoin);
  });

  it("includes links in calendar exports for registrants and prevents shared caching", async () => {
    const response = await exportEvent(detailRequest, detailParams);
    expect(response.ok).toBe(true);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).data.icsData.includes(meetingLink)).toBe(registered);
  });
});

it("saves the link without including it in the broadcast announcement", async () => {
  mocks.requireAdmin.mockResolvedValue({ user: { id: "admin-id", role: "ADMIN" } });
  mocks.createEvent.mockResolvedValue(event);
  mocks.dispatch.mockResolvedValue(undefined);
  const response = await createEvent(new NextRequest("https://example.com/api/events", {
    method: "POST",
    body: JSON.stringify({
      title: event.title,
      description: event.description,
      date: event.date.toISOString(),
      type: event.type,
      meetingLink,
    }),
  }));
  expect(response.status).toBe(201);
  expect(mocks.createEvent).toHaveBeenCalledWith(expect.objectContaining({ meetingLink }));
  expect(mocks.dispatch).toHaveBeenCalledWith(expect.objectContaining({ category: "EVENT_POSTED" }));
  expect(mocks.dispatch.mock.calls[0][0].payload).not.toHaveProperty("meetingLink");
});

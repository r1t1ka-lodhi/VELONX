type EventViewer = { id?: string; role?: string };

export function eventForViewer<T extends {
  meetingLink?: string | null;
  attendees?: { userId: string }[];
}>(
  event: T,
  viewer?: EventViewer | null,
  isRegistered = Boolean(viewer?.id && event.attendees?.some(attendee => attendee.userId === viewer.id)),
) {
  return {
    ...event,
    meetingLink: isRegistered || viewer?.role === "ADMIN" ? event.meetingLink ?? null : null,
    isUserRegistered: isRegistered,
  };
}

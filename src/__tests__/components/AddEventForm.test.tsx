import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import AddEventForm from "@/components/events/AddEventForm";
import { eventsApi } from "@/lib/api/client";

vi.mock("@/lib/api/client", () => ({
  ApiClientError: Error,
  eventsApi: { create: vi.fn() },
}));

it("creates an event through the normal API before closing the dialog", async () => {
  vi.mocked(eventsApi.create).mockResolvedValue({
    success: true,
  } as Awaited<ReturnType<typeof eventsApi.create>>);
  const onOpenChange = vi.fn();
  const onEventAdded = vi.fn();
  render(<AddEventForm open onOpenChange={onOpenChange} onEventAdded={onEventAdded} />);

  fireEvent.change(screen.getByLabelText(/Event Title/), { target: { value: "Builder Workshop" } });
  fireEvent.change(screen.getByLabelText(/Description/), { target: { value: "Build a project together" } });
  fireEvent.change(screen.getByLabelText(/^Date/), { target: { value: "2099-01-01" } });
  fireEvent.change(screen.getByLabelText(/^Time/), { target: { value: "13:00" } });
  fireEvent.change(screen.getByLabelText(/Meeting Link/), { target: { value: "https://meet.example.com/session" } });
  fireEvent.change(screen.getByLabelText(/Maximum Attendees/), { target: { value: "40" } });

  fireEvent.click(screen.getByRole("button", { name: "Create Event" }));
  await waitFor(() => expect(onEventAdded).toHaveBeenCalledOnce());
  expect(eventsApi.create).toHaveBeenCalledWith(expect.objectContaining({
    title: "Builder Workshop",
    meetingLink: "https://meet.example.com/session",
    type: "WORKSHOP",
    maxSeats: 40,
  }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
});

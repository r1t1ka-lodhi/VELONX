import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useSession } from "next-auth/react";
import toast from "react-hot-toast";
import SubmitProjectPage from "@/app/submit-project/page";
import { secureFetch } from "@/lib/utils/csrf";

vi.mock("@/lib/utils/csrf", () => ({ secureFetch: vi.fn() }));
vi.mock("react-hot-toast", () => ({ default: { error: vi.fn() } }));

it("submits a typed technology once and keeps the project idea available after a rejected save", async () => {
  vi.mocked(useSession).mockReturnValue({
    data: { user: { id: "student-id" }, expires: "" },
    status: "authenticated",
    update: vi.fn(),
  });
  let finish!: (response: Response) => void;
  vi.mocked(secureFetch)
    .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(Response.json({ success: true }, { status: 201 }));

  render(<SubmitProjectPage />);
  fireEvent.change(screen.getByLabelText(/Project Title/), { target: { value: "Study planner" } });
  fireEvent.change(screen.getByLabelText(/Project Description/), { target: { value: "Plan study sessions" } });
  fireEvent.change(screen.getByPlaceholderText(/e.g., React/), { target: { value: "React" } });
  fireEvent.change(screen.getByLabelText(/Project Goals/), { target: { value: "Make a weekly plan" } });
  fireEvent.change(screen.getByLabelText(/Ideal Team Size/), { target: { value: "3" } });

  const button = screen.getByRole("button", { name: "Submit Project Idea" });
  fireEvent.click(button);
  fireEvent.submit(button.closest("form")!);
  expect(secureFetch).toHaveBeenCalledTimes(1);
  expect(button).toBeDisabled();
  const [url, options] = vi.mocked(secureFetch).mock.calls[0];
  expect(url).toBe("/api/user-requests");
  const payload = JSON.parse(String(options?.body));
  expect(payload.type).toBe("PROJECT_SUBMISSION");
  expect(JSON.parse(payload.reason)).toMatchObject({ title: "Study planner", techStack: ["React"] });

  await act(async () => finish(Response.json({
    success: false,
    error: { message: "Please try again" },
  }, { status: 503 })));
  expect(toast.error).toHaveBeenCalledWith("Please try again");
  expect(screen.getByLabelText(/Project Title/)).toHaveValue("Study planner");
  expect(button).toBeEnabled();
  fireEvent.click(button);
  await waitFor(() => expect(screen.getByText(/Thank you for submitting your project idea/)).toBeInTheDocument());
});

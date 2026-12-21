import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signIn } from "next-auth/react";
import { beforeEach, expect, it, vi } from "vitest";
import LoginPage from "@/app/auth/login/page";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

beforeEach(() => vi.clearAllMocks());

it("shows a credentials error and lets the user retry even if the HTTP response succeeded", async () => {
  vi.mocked(signIn).mockResolvedValueOnce({
    ok: true,
    status: 200,
    error: "CredentialsSignin",
    code: "credentials",
    url: null,
  });
  render(<LoginPage />);
  const button = screen.getByRole("button", { name: "Sign In" });
  fireEvent.submit(button.closest("form")!);
  expect(await screen.findByText(/sign-in failed/i)).toBeInTheDocument();
  expect(button).toBeEnabled();
  expect(push).not.toHaveBeenCalled();
});

it("still redirects after a successful credential sign-in", async () => {
  vi.mocked(signIn).mockResolvedValueOnce({ ok: true, status: 200, url: "/home" });
  render(<LoginPage />);
  const button = screen.getByRole("button", { name: "Sign In" });
  fireEvent.submit(button.closest("form")!);
  await waitFor(() => expect(push).toHaveBeenCalledWith("/home"), { timeout: 2000 });
});

import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthProvider, useAuth } from "../app/provider/auth-context";
import { fetchData } from "../app/lib/fetch-util";
vi.mock("../app/lib/fetch-util", () => ({ fetchData: vi.fn(), postData: vi.fn(), getApiErrorMessage: () => "Server may be waking up. Try again." }));
function State() { const auth = useAuth(); return <p>{auth.isLoading ? "Connecting" : auth.isAuthenticated ? "Signed in" : "Signed out"}</p>; }
function mount() { return render(<QueryClientProvider client={new QueryClient()}><AuthProvider><State /></AuthProvider></QueryClientProvider>); }
afterEach(() => { cleanup(); localStorage.clear(); vi.clearAllMocks(); });
it("temporary cold-start failure preserves the token and offers retry", async () => {
  localStorage.setItem("token", "test-session"); vi.mocked(fetchData).mockRejectedValue({ code: "ECONNABORTED" });
  mount(); expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole("button", { name: "Retry connection" })).toBeTruthy();
  expect(localStorage.getItem("token")).toBe("test-session");
});
it("invalid sessions are still removed", async () => {
  localStorage.setItem("token", "expired-session"); vi.mocked(fetchData).mockRejectedValue({ response: { status: 401 } });
  mount(); await screen.findByText("Signed out"); expect(localStorage.getItem("token")).toBeNull();
});
it("a delayed successful restoration keeps its loading state until resolved", async () => {
  localStorage.setItem("token", "test-session");
  let complete!: (value: any) => void;
  vi.mocked(fetchData).mockImplementation(() => new Promise((resolve) => { complete = resolve; }));
  mount(); expect(screen.getByText("Connecting")).toBeTruthy();
  complete({ user: { id: "test-user", name: "Test" } });
  await waitFor(() => expect(screen.getByText("Signed in")).toBeTruthy());
});

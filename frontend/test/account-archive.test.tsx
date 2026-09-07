import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import SettingsPage from "../app/routes/dashboard/settings";
import ArchivedPage from "../app/routes/dashboard/archived";
import { getSafeRedirectPath } from "../app/lib/navigation";

const mocks = vi.hoisted(() => ({
  fetchData: vi.fn(), updateData: vi.fn(), postData: vi.fn(), patchData: vi.fn(), deleteData: vi.fn(),
  updateUser: vi.fn(), logout: vi.fn(), role: "owner",
}));
vi.mock("@/lib/fetch-util", () => ({ ...mocks, getApiErrorMessage: () => "Request failed" }));
vi.mock("@/provider/auth-context", () => ({ useAuth: () => ({ user: { id: "u1", name: "Original" }, updateUser: mocks.updateUser, logout: mocks.logout }) }));
vi.mock("@/provider/workspace-context", () => ({ useWorkspace: () => ({ selectedWorkspace: { _id: "w1", name: "Workspace", owner: "u1", members: [{ user: "u1", role: mocks.role }] }, isLoading: false }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const profile = { id: "u1", name: "Original", email: "user@example.com", isEmailVerified: true };
const project = { _id: "p1", name: "Old project", description: "Past work", workspace: "w1", status: "archived", color: "#2563EB", deadline: null, createdAt: "2026-01-01", updatedAt: "2026-01-02", createdBy: "u1" };
function show(page: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}><MemoryRouter>{page}</MemoryRouter></QueryClientProvider>);
}
beforeEach(() => { vi.clearAllMocks(); mocks.role = "owner"; });
afterEach(cleanup);
it("keeps invitation/auth return destinations on the application origin", () => {
  expect(getSafeRedirectPath("/invitations/abc?from=login")).toBe("/invitations/abc?from=login");
  for (const path of ["https://evil.example", "//evil.example", "/\\evil.example", "/\nevil.example", "javascript:alert(1)"]) expect(getSafeRedirectPath(path)).toBe("/dashboard");
});
describe("account settings", () => {
  it("loads profile, keeps email read-only, and saves only the edited name", async () => {
    mocks.fetchData.mockResolvedValue({ user: profile });
    mocks.updateData.mockResolvedValue({ user: { ...profile, name: "New Name" } });
    show(<SettingsPage />);
    const user = userEvent.setup();
    const name = await screen.findByLabelText("Name");
    expect((screen.getByLabelText("Email") as HTMLInputElement).readOnly).toBe(true);
    await user.clear(name); await user.type(name, "New Name"); await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(mocks.updateData).toHaveBeenCalledWith("/user/profile", { name: "New Name" }));
    await waitFor(() => expect(mocks.updateUser).toHaveBeenCalledWith({ ...profile, name: "New Name" }));
  });
  it("does not submit mismatched passwords and logs out after successful change", async () => {
    mocks.fetchData.mockResolvedValue({ user: profile }); mocks.postData.mockResolvedValue({});
    show(<SettingsPage />); const user = userEvent.setup();
    await user.type(await screen.findByLabelText("Current password"), "old-password");
    await user.type(screen.getByLabelText("New password"), "new-password");
    await user.type(screen.getByLabelText("Confirm new password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Change password" })); expect(mocks.postData).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText("Confirm new password")); await user.type(screen.getByLabelText("Confirm new password"), "new-password");
    await user.click(screen.getByRole("button", { name: "Change password" }));
    await waitFor(() => expect(mocks.logout).toHaveBeenCalledOnce());
  });
  it("offers retry after profile load fails", async () => {
    mocks.fetchData.mockRejectedValue(new Error("offline")); show(<SettingsPage />);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeTruthy();
  });
});
describe("archived projects", () => {
  it("queries the selected workspace archive and restores to active", async () => {
    mocks.fetchData.mockResolvedValue({ projects: [project] }); mocks.patchData.mockResolvedValue({ project: { ...project, status: "active" } });
    show(<ArchivedPage />); const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Restore" }));
    await waitFor(() => expect(mocks.patchData).toHaveBeenCalledWith("/projects/p1", { status: "active" }));
    expect(mocks.fetchData.mock.calls[0][0]).toContain("/workspaces/w1/projects?");
    expect(mocks.fetchData.mock.calls[0][0]).toContain("status=archived");
  });
  it("requires explicit confirmation before permanent deletion", async () => {
    mocks.fetchData.mockResolvedValue({ projects: [project] }); mocks.deleteData.mockResolvedValue({});
    show(<ArchivedPage />); const user = userEvent.setup();
    await user.click(await screen.findByRole("button", { name: "Delete" })); expect(mocks.deleteData).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "Permanently delete" }));
    await waitFor(() => expect(mocks.deleteData).toHaveBeenCalledWith("/projects/p1"));
  });
  it("keeps viewer access read-only", async () => {
    mocks.role = "viewer"; mocks.fetchData.mockResolvedValue({ projects: [project] }); show(<ArchivedPage />);
    await screen.findByText("Old project");
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  });
});

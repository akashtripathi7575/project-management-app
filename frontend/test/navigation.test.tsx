import React from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router";
import { Header } from "../app/components/layout/header";
import { SidebarComponent } from "../app/components/layout/sidebar-component";
vi.mock("@/provider/auth-context", () => ({ useAuth: () => ({ user: { name: "Test" }, logout: vi.fn() }) }));
vi.mock("@/provider/workspace-context", () => ({ useWorkspace: () => ({ workspaces: [], selectedWorkspace: null, selectWorkspace: vi.fn(), isLoading: false }) }));
vi.mock("@/components/notification-menu", () => ({ NotificationMenu: () => null }));
afterEach(cleanup);
it("My Account navigates to account settings", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><Header onCreateWorkspace={() => {}} /><Routes><Route path="/dashboard/settings" element={<h1>Settings destination</h1>} /><Route path="/" element={null} /></Routes></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Open account menu" }));
  await user.click(await screen.findByRole("menuitem", { name: "My Account" }));
  expect(await screen.findByRole("heading", { name: "Settings destination" })).toBeTruthy();
});
it("sidebar toggles both ways and icon links retain accessible names", async () => {
  const user = userEvent.setup(); render(<MemoryRouter><SidebarComponent currentWorkspace={null} /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Collapse sidebar" }));
  expect(screen.getByRole("link", { name: "Archived" }).getAttribute("href")).toBe("/dashboard/archived");
  await user.click(screen.getByRole("button", { name: "Expand sidebar" }));
  expect(screen.getByRole("button", { name: "Collapse sidebar" }).getAttribute("aria-expanded")).toBe("true");
});

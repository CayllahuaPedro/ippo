import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AppShell } from "./app-shell";

const navigation = vi.hoisted(() => ({ pathname: "/reader" }));
vi.mock("next/navigation", () => ({ usePathname: () => navigation.pathname }));
vi.mock("@/components/ui/theme-toggle", () => ({ ThemeToggle: () => null }));
vi.mock("@/features/auth", () => ({ AccountMenu: () => null }));

describe("AppShell", () => {
  it("names the home link Ippo and shows the decorative mark in it", () => {
    render(<AppShell>content</AppShell>);
    const home = screen.getByRole("link", { name: "Ippo" });
    expect(home.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
  });
});

describe("AppShell navigation", () => {
  it("hides the Tutor section in production when the tutor service is not configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_TUTOR_API", "");
    render(<AppShell>content</AppShell>);
    expect(screen.queryByRole("link", { name: "Tutor" })).toBeNull();
    vi.unstubAllEnvs();
  });

  it("shows the Tutor section once the tutor service is configured", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_TUTOR_API", "https://tutor.example.com");
    render(<AppShell>content</AppShell>);
    expect(screen.getAllByRole("link", { name: "Tutor" }).length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });

  it("keeps the Reader section current inside a book", () => {
    navigation.pathname = "/reader/book-1";
    render(<AppShell>content</AppShell>);
    const current = screen.getAllByRole("link", { name: "Reader" }).map((link) => link.getAttribute("aria-current"));
    expect(current).toEqual(["page", "page"]);
    navigation.pathname = "/reader";
  });
});

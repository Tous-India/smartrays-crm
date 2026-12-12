import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render } from "@testing-library/react";
import AuthLayout from "./components/AuthLayout";

/**
 * The product is "Smartrays CRM" everywhere a person sees it (2026-12-12):
 * the browser tab title, the installed-app name, and the login page. Never
 * "CMS".
 */
describe("product name", () => {
  it("the page title says Smartrays CRM", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    expect(html).toMatch(/<title>Smartrays CRM<\/title>/);
    expect(html).not.toMatch(/\bCMS\b/);
  });

  it("the installed-app name says CRM", () => {
    const manifest = JSON.parse(readFileSync(resolve(process.cwd(), "public/site.webmanifest"), "utf8"));
    expect(manifest.name).toBe("Smartrays Solutions CRM");
    expect(manifest.short_name).toBe("Smartrays CRM");
  });

  it("the login page never says CMS", () => {
    const { container } = render(<AuthLayout>x</AuthLayout>);
    expect(container.textContent).toContain("Smartrays CRM");
    expect(container.textContent).not.toMatch(/\bCMS\b/);
  });
});

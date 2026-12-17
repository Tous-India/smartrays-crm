import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { validatedValues } from "./form.utils";
import ContactFormModal from "../modules/customer/components/ContactFormModal";

// Overnight 2026-12-03: 13 modals awaited form.validateFields() bare, so
// pressing OK on an incomplete form threw an uncaught rejection ("pageerror
// Object") on top of the inline field errors AntD already shows.
describe("validatedValues", () => {
  it("returns the values when the form is valid", async () => {
    const form = { validateFields: vi.fn().mockResolvedValue({ name: "Asha" }) };
    await expect(validatedValues(form)).resolves.toEqual({ name: "Asha" });
  });

  it("returns null instead of throwing when a field is invalid", async () => {
    const form = { validateFields: vi.fn().mockRejectedValue({ errorFields: [{ name: ["name"] }] }) };
    await expect(validatedValues(form)).resolves.toBeNull();
  });

  it("still throws anything that is not a validation failure", async () => {
    const form = { validateFields: vi.fn().mockRejectedValue(new Error("boom")) };
    await expect(validatedValues(form)).rejects.toThrow("boom");
  });
});

describe("a modal pressed OK while incomplete", () => {
  it("shows the field error and leaves no unhandled rejection", async () => {
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    globalThis.process.on("unhandledRejection", onUnhandled);
    const onSubmit = vi.fn();
    try {
      render(<ContactFormModal open mode="add" onSubmit={onSubmit} onCancel={vi.fn()} />);
      await userEvent.click(screen.getByRole("button", { name: "OK" }));
      await new Promise((r) => setTimeout(r, 50));
      expect(onSubmit).not.toHaveBeenCalled();
      expect(unhandled).toEqual([]);
    } finally {
      globalThis.process.off("unhandledRejection", onUnhandled);
    }
  });
});

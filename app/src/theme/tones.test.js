import fs from "fs";
import path from "path";
import { TONES, STATUS_TONES, toneFor } from "./tones";

/**
 * The app's status colours are the website's (2026-12-10): read the web's
 * own token and status files and compare value for value, so a change on
 * one side that forgets the other fails here.
 */
const web = (file) => fs.readFileSync(path.join(__dirname, "../../../frontend/src/theme", file), "utf8");

test("every tone matches the web's tokens.js", () => {
  const source = web("tokens.js");
  Object.entries(TONES).forEach(([name, tone]) => {
    const line = source.match(new RegExp(`\\n\\s+${name}: \\{([^}]*)\\}`))[1];
    ["fg", "bg", "border", "solid"].forEach((key) => {
      expect(line).toContain(`${key}: "${tone[key]}"`);
    });
  });
});

test("every status tone matches the web's status.js", () => {
  const source = web("status.js");
  Object.entries(STATUS_TONES).forEach(([domain, statuses]) => {
    Object.entries(statuses).forEach(([status, tone]) => {
      expect(source).toMatch(new RegExp(`${domain}: \\{[^}]*\\b${status}: "${tone}"`, "s"));
    });
  });
});

test("an unknown status is neutral", () => {
  expect(toneFor("live", "nope")).toBe("neutral");
  expect(toneFor("complaint", "on_the_way")).toBe("progress");
});

/* global process */
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

// Owner, 15 Dec 2026 — Smartrays sells solar plants, but some screens still
// carried wording from a digital-agency CRM ("Website", "Social Media Mgmt").
// This reads the web, app and backend source (comments stripped) so that
// wording cannot come back. The company website as a LEAD SOURCE is correct
// and is not matched here.
const ROOT = path.resolve(process.cwd(), "..");
const FOLDERS = ["frontend/src", "app/src", "backend/src"];
const AGENCY_WORDS =
  /social media|\bSEO\b|digital marketing|marketing (?:service|plan|campaign)|\bcampaigns?\b|web ?site (?:build|retainer|design|development)|e\.g\. "?website|web design|graphic design|\bhosting\b|\bretainer\b|account manager|credentials vault/i;

function sourceFiles(folder) {
  return fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(folder, entry.name);
    if (entry.isDirectory()) return entry.name === "node_modules" || entry.name === "scripts" ? [] : sourceFiles(full);
    return /\.jsx?$/.test(entry.name) && !/\.test\.jsx?$/.test(entry.name) ? [full] : [];
  });
}

const withoutComments = (code) => code.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

describe("no agency wording in what people read", () => {
  it.each(FOLDERS)("%s", (folder) => {
    const found = sourceFiles(path.join(ROOT, folder)).flatMap((file) =>
      withoutComments(fs.readFileSync(file, "utf8"))
        .split("\n")
        .filter((line) => AGENCY_WORDS.test(line))
        .map((line) => `${path.relative(ROOT, file)}: ${line.trim()}`)
    );
    expect(found).toEqual([]);
  });
});

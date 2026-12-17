/**
 * Every word on screen in Hindi (2026-12-08). Two checks over the source:
 *
 * 1. Every `t("…")` / `markT("…")` literal has a Hindi entry, and the entry
 *    keeps the same {placeholders}.
 * 2. No English is written straight into a screen: JSX text between tags,
 *    and the text props a person reads (title, label, subtitle, placeholder,
 *    hint, message, accessibilityLabel), must go through t().
 */
const fs = require("fs");
const path = require("path");
const hi = require("./hi").default;

const SRC = path.join(__dirname, "..");

function sourceFiles(dir = SRC) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    if (!/\.(js|jsx)$/.test(entry.name) || /\.test\./.test(entry.name)) return [];
    if (full.includes(`${path.sep}i18n${path.sep}`)) return [];
    return [full];
  });
}

const FILES = sourceFiles().map((file) => ({ file: path.relative(SRC, file), text: fs.readFileSync(file, "utf8") }));

function unescape(literal) {
  return literal.replace(/\\(["'`\\])/g, "$1").replace(/\\n/g, "\n");
}

function keysIn(text) {
  const keys = [];
  const pattern = /\b(?:t|markT)\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`\\$]|\\.)*)`)/g;
  for (const match of text.matchAll(pattern)) {
    keys.push(unescape(match[1] ?? match[2] ?? match[3]));
  }
  return keys;
}

const placeholders = (value) => [...value.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

// Words that are the same in both languages (brand, units, codes people know).
const ALLOWED_RAW = /^(Smartrays|OTP|UPI|GPS|PDF|OK|km|m|h|₹|—|·|×|•|\.|,|:|\/|-|\+)$/;

describe("Hindi coverage", () => {
  it("has a Hindi entry for every t() and markT() text", () => {
    const missing = [];
    for (const { file, text } of FILES) {
      for (const key of keysIn(text)) {
        if (!Object.prototype.hasOwnProperty.call(hi, key)) missing.push(`${file}: ${JSON.stringify(key)}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("keeps the same {placeholders} in Hindi", () => {
    const wrong = Object.entries(hi)
      .filter(([english, hindi]) => placeholders(english) !== placeholders(hindi))
      .map(([english, hindi]) => `${english} → ${hindi}`);
    expect(wrong).toEqual([]);
  });

  it("writes no English straight into a screen", () => {
    const raw = [];
    for (const { file, text } of FILES.filter((entry) => entry.file.endsWith(".jsx"))) {
      // Comments can hold anything.
      const code = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
      for (const match of code.matchAll(/(?:(?<!=)>|\}(?=[^<>{}]*<\/))([^<>{}]*[A-Za-z]{2,}[^<>{}]*)(?:<|\{)/g)) {
        const words = match[1].trim();
        // A generic like useState<string>() or an arrow (=>) is not JSX text.
        if (!words || /=$|^\s*\(|[;=]|\w\(|\)\s*[:?]|\?\s*\(|&&|\|\|/.test(words) || ALLOWED_RAW.test(words)) continue;
        raw.push(`${file}: text ${JSON.stringify(words)}`);
      }
      for (const match of code.matchAll(/\b(title|label|subtitle|placeholder|hint|message|accessibilityLabel|what)="([^"]*[A-Za-z]{2,}[^"]*)"/g)) {
        if (ALLOWED_RAW.test(match[2])) continue;
        raw.push(`${file}: ${match[1]}=${JSON.stringify(match[2])}`);
      }
    }
    expect(raw).toEqual([]);
  });
});

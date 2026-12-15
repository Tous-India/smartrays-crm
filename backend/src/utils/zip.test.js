import { describe, it, expect } from "vitest";
import { buildZip, crc32 } from "./zip.js";

/** Reads a stored zip back the way an unzip tool does: end record → central directory → each file. */
function readZip(buffer) {
  const end = buffer.length - 22;
  expect(buffer.readUInt32LE(end)).toBe(0x06054b50);
  const count = buffer.readUInt16LE(end + 10);
  let at = buffer.readUInt32LE(end + 16);
  expect(at + buffer.readUInt32LE(end + 12)).toBe(end);

  return Array.from({ length: count }, () => {
    expect(buffer.readUInt32LE(at)).toBe(0x02014b50);
    const crc = buffer.readUInt32LE(at + 16);
    const size = buffer.readUInt32LE(at + 24);
    const nameLength = buffer.readUInt16LE(at + 28);
    const name = buffer.subarray(at + 46, at + 46 + nameLength).toString("utf8");
    const local = buffer.readUInt32LE(at + 42);
    at += 46 + nameLength;

    expect(buffer.readUInt32LE(local)).toBe(0x04034b50);
    expect(buffer.readUInt16LE(local + 8)).toBe(0); // stored
    expect(buffer.readUInt32LE(local + 14)).toBe(crc);
    expect(buffer.readUInt32LE(local + 18)).toBe(size);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const data = buffer.subarray(start, start + size);
    expect(crc32(data)).toBe(crc);
    return { name, data };
  });
}

describe("buildZip", () => {
  it("crc32 matches the standard check value", () => {
    expect(crc32(Buffer.from("123456789"))).toBe(0xcbf43926);
  });

  it("the files read back byte for byte, with their names", () => {
    const files = [
      { name: "Deepak Yadav - payslip 2026-11.pdf", data: Buffer.from("%PDF-1.3 one") },
      { name: "\u0930\u093f\u0924\u0941.pdf", data: Buffer.alloc(70000, 7) },
      { name: "empty.txt", data: Buffer.alloc(0) },
    ];
    expect(readZip(buildZip(files))).toEqual(files);
  });

  it("two files with one name are both kept", () => {
    const names = readZip(buildZip([1, 2, 3].map((n) => ({ name: "Amit.pdf", data: Buffer.from([n]) })))).map((file) => file.name);
    expect(names).toEqual(["Amit.pdf", "Amit (2).pdf", "Amit (3).pdf"]);
  });

  it("a name can never leave the folder it is unzipped into", () => {
    const [file] = readZip(buildZip([{ name: "../../a/b\\c.pdf", data: Buffer.from("x") }]));
    expect(file.name).not.toMatch(/[\\/]/);
  });
});

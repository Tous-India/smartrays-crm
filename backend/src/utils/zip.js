/**
 * A minimal zip writer (owner, 15 Dec 2026: a month's payslips in one file).
 * Files are STORED, not compressed — PDFs are compressed already — so this is
 * only the format's headers and a CRC-32, with no new package. Good for the
 * small files it is used for (under 4 GB and 65,535 files; no zip64).
 */
const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  return value >>> 0;
});

export function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

const VERSION = 20;
const UTF8_NAMES = 0x0800;

/** MS-DOS date and time, which is what the format stores. */
function dosTime(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** A plain file name: no folders, and unlike any name already used. */
function uniqueName(name, used) {
  const safe = String(name).replace(/[\\/:*?"<>|]/g, "-").replace(/^\.+/, "") || "file";
  const dot = safe.lastIndexOf(".");
  const [base, extension] = dot > 0 ? [safe.slice(0, dot), safe.slice(dot)] : [safe, ""];
  let candidate = safe;
  for (let n = 2; used.has(candidate.toLowerCase()); n += 1) candidate = `${base} (${n})${extension}`;
  used.add(candidate.toLowerCase());
  return candidate;
}

/** `files`: [{ name, data: Buffer }] → the zip as a Buffer. */
export function buildZip(files, now = new Date()) {
  const { time, day } = dosTime(now);
  const used = new Set();
  const parts = [];
  const directory = [];
  let offset = 0;

  for (const file of files) {
    const name = Buffer.from(uniqueName(file.name, used), "utf8");
    // The fields the local header and the directory entry share.
    const shared = Buffer.alloc(26);
    shared.writeUInt16LE(VERSION, 0);
    shared.writeUInt16LE(UTF8_NAMES, 2);
    shared.writeUInt16LE(0, 4); // stored
    shared.writeUInt16LE(time, 6);
    shared.writeUInt16LE(day, 8);
    shared.writeUInt32LE(crc32(file.data), 10);
    shared.writeUInt32LE(file.data.length, 14);
    shared.writeUInt32LE(file.data.length, 18);
    shared.writeUInt16LE(name.length, 22);

    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), shared, name]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    directory.push(Buffer.from("PK\x01\x02", "latin1"), Buffer.from([VERSION, 0]), shared, tail, name);
    parts.push(local, file.data);
    offset += local.length + file.data.length;
  }

  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);

  return Buffer.concat([...parts, central, end]);
}

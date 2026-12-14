/**
 * Removes database connection strings, URL credentials and known secret values
 * from text before it is printed or logged (added 14 Dec 2026, after a failed
 * read-only script printed a full Atlas connection string, password included).
 *
 * - any mongodb:// or mongodb+srv:// string becomes `<database-uri>`;
 * - any other `scheme://user:pass@` keeps the scheme and host but loses the
 *   credentials (`scheme://<credentials>@host`); this also catches a Mongo URI
 *   that code rewrote to http:// before failing;
 * - every exact value in `secrets` (e.g. the URI itself, its user and
 *   password) is replaced wherever it appears, also URL- or JSON-escaped.
 *   Values shorter than 4 characters are ignored so ordinary text survives.
 */
const MONGO_URI = /mongodb(?:\+srv)?:\/\/[^\s'"`<>]+/gi;
const URL_CREDENTIALS = /\b([a-z][a-z0-9+.-]*:\/\/)[^\s/@'"`<>]+@/gi;

function variants(secret) {
  const out = new Set([secret]);
  try {
    out.add(encodeURIComponent(secret));
    out.add(decodeURIComponent(secret));
  } catch {
    // not URI-decodable: the raw value is enough
  }
  out.add(JSON.stringify(secret).slice(1, -1));
  return [...out].filter((v) => v && v.length >= 4).sort((a, b) => b.length - a.length);
}

export function redactSecrets(input, secrets = []) {
  let text = input instanceof Error ? `${input.name}: ${input.message}\n${input.stack || ""}` : String(input);
  for (const secret of secrets) {
    if (typeof secret !== "string" || secret.length < 4) continue;
    for (const v of variants(secret)) text = text.split(v).join("<redacted>");
  }
  return text.replace(MONGO_URI, "<database-uri>").replace(URL_CREDENTIALS, "$1<credentials>@");
}

/**
 * The parts of a connection string worth redacting on their own: the whole
 * string, the user name, the password and each host.
 */
export function secretPartsOfUri(uri) {
  if (!uri || typeof uri !== "string") return [];
  const parts = [uri];
  const match = uri.match(/^[a-z+]+:\/\/([^:@/]+)(?::([^@/]+))?@([^/?]+)/i);
  if (match) {
    const [, user, password, hosts] = match;
    parts.push(user);
    if (password) parts.push(password);
    for (const host of hosts.split(",")) parts.push(host.split(":")[0]);
  }
  return parts.filter((p) => p && p.length >= 4);
}

/**
 * Line-buffered redactor for streamed output: text is only emitted line by
 * line, so a secret split across two chunks is still caught. Call end() to
 * flush the last partial line.
 */
export function createLineRedactor(emit, secrets = []) {
  let buffer = "";
  return {
    write(chunk) {
      buffer += String(chunk);
      const lastNewline = buffer.lastIndexOf("\n");
      if (lastNewline === -1) return;
      emit(redactSecrets(buffer.slice(0, lastNewline + 1), secrets));
      buffer = buffer.slice(lastNewline + 1);
    },
    end() {
      if (buffer) emit(redactSecrets(buffer, secrets));
      buffer = "";
    },
  };
}

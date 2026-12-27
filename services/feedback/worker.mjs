const origin = "https://moosquitoouo.github.io";
const route = "/api/feedback";
const publicRoot = origin + "/ff14-raid-hub/#";
const maxBytes = 24 * 1024;
const phases = { ucob: ["p1","p2","p3","p4","p5"], dsr: ["p1","p2","p3","p4","p45","p5","p6","p7"], fru: ["p1","p2","p25","p3","p4","p5"], top: ["p1","p2","p3","p4","p5","p6"], tea: ["p1","p15","p2","p3","p4"], uwu: ["p1","p2","p3","p4a","p4b"], m5s: ["p1","p2","p3"], m6s: ["p1","p2","p3","p4","p5"], m7s: ["p1","p2","p3"], m8s: ["p1","p2","p3","p4","p5","p6","p7"], m9s: ["p1","p2","p3","p4"], m10s: ["p1","p2","p3","p4","p5"], m11s: ["p1","p2","p3"], m12s: ["p1","p2","p3","p4","p5","p6","p7","p8"] };
const heavyweightSimPhases = {"m9s":["p1","p2","p3","p4"],"m10s":["p1","p2","p3","p4","p5"],"m11s":["p1","p2","p3"],"m12s":["p1","p2","p3","p4","p5","p6","p7","p8"]};
const names = ["id","kind","raid","phase","view","title","body","seed","website"];
// The limits are checked within the write, not in separate racy read requests.
const insert = "INSERT INTO feedback (id,kind,raid,phase,view,page,title,body,seed) " +
  "SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM feedback WHERE created_at > unixepoch() - 60) < 24 " +
  "AND (SELECT count(*) FROM feedback WHERE created_at > unixepoch() - 86400) < 250 ON CONFLICT(id) DO NOTHING";
const find = "SELECT kind,raid,phase,view,page,title,body,seed FROM feedback WHERE id=?";
const cors = { "Access-Control-Allow-Origin": origin, Vary: "Origin" };

function respond(status, body, headers = {}) {
  return Response.json(body, {
    status, headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...headers },
  });
}

function parse(data) {
  if (!data || typeof data !== "object" || Array.isArray(data) ||
      Object.keys(data).some((key) => !names.includes(key) || typeof data[key] !== "string")) return null;
  const { id, kind, raid = "", phase = "", view = "", website = "" } = data;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id ?? "") ||
      !["guide","sim","website"].includes(kind) || website !== "") return null;
  let page = "";
  if (raid || phase || view) {
    if (!Object.hasOwn(phases, raid) || !phases[raid].includes(phase) || !["guide","sim"].includes(view) ||
        (raid === "uwu" && phase === "p1" && view === "sim") ||
        (view === "sim" && Object.hasOwn(heavyweightSimPhases, raid) && !heavyweightSimPhases[raid].includes(phase))) return null;
    page = publicRoot + "/raid/" + raid + "/" + phase + "/" + view;
  }
  const title = (data.title ?? "").trim().normalize("NFC");
  const body = (data.body ?? "").trim().normalize("NFC").replace(/\r\n?/g, "\n");
  const seed = (data.seed ?? "").trim().normalize("NFC");
  if (title.length > 120 || body.length > 4000 || seed.length > 80 ||
      (seed && kind !== "sim") || /[\u0000-\u001f\u007f]/u.test(title + seed) ||
      /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(body) ||
      /[\ud800-\udfff]/u.test(title + body + seed)) return null;
  if ([...title].length < 8 || [...body].length < 20) return null;
  return { id, kind, raid, phase, view, page, title, body, seed };
}

async function boundedJson(request) {
  if (Number(request.headers.get("Content-Length")) > maxBytes) throw new RangeError("oversize");
  const reader = request.body?.getReader();
  if (!reader) throw new SyntaxError("missing body");
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0, input = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new RangeError("oversize");
      input += decoder.decode(value, { stream: true });
    }
    input += decoder.decode();
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  } finally {
    reader.releaseLock();
  }
  return JSON.parse(input);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== route || url.search) return respond(404, { ok: false });
    const method = request.method;
    if (request.headers.get("Origin") !== origin) return respond(403, { ok: false }, { Vary: "Origin" });
    if (method === "OPTIONS") {
      if (request.headers.get("Access-Control-Request-Method") !== "POST" ||
          (request.headers.get("Access-Control-Request-Headers") ?? "").split(",").some(
            (header) => !["","content-type"].includes(header.trim().toLowerCase()))) {
        return respond(400, { ok: false }, cors);
      }
      return new Response(null, { status: 204, headers: {
        ...cors, Allow: "POST, OPTIONS", "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "600",
      } });
    }
    if (method !== "POST") return respond(405, { ok: false }, { ...cors, Allow: "POST, OPTIONS" });
    const fail = (status, code, headers = {}) => respond(status, { ok: false, code }, { ...cors, ...headers });
    if (request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() !== "application/json") {
      return fail(415, "invalid");
    }
    let data;
    try { data = parse(await boundedJson(request)); }
    catch (error) { return error instanceof RangeError ? fail(413, "too_large") : fail(400, "invalid"); }
    if (!data) return fail(400, "invalid");
    const { id, ...fields } = data;
    try {
      const db = env.DB.withSession("first-primary");
      const result = await db.prepare(insert).bind(
        id, fields.kind, fields.raid, fields.phase, fields.view, fields.page, fields.title, fields.body, fields.seed,
      ).run();
      if (result.success !== true || typeof result.meta?.changes !== "number") return fail(503, "unavailable");
      if (result.meta.changes === 1) return respond(201, { ok: true, id }, cors);
      const previous = await db.prepare(find).bind(id).first();
      if (previous) return Object.entries(fields).every(([key, value]) => previous[key] === value)
        ? respond(200, { ok: true, id }, cors) : fail(409, "conflict");
      return fail(429, "busy", { "Retry-After": "600" });
    } catch {
      return fail(503, "unavailable");
    }
  },
};

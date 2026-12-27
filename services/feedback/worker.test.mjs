import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import worker from "./worker.mjs";

const origin = "https://moosquitoouo.github.io";
const valid = () => ({
  id: crypto.randomUUID(), kind: "sim", raid: "uwu", phase: "p3", view: "sim", seed: "titan-left",
  title: "土神落石範圍實測", body: "這是測試用回報，不代表遊戲中的實際問題。請勿當成玩家回報。",
});
const setup = () => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("./drizzle/0000_feedback.sql", import.meta.url), "utf8"));
  const env = { DB: { withSession: () => ({
    prepare: (sql) => ({ bind: (...args) => ({
      run: () => ({ success: true, meta: db.prepare(sql).run(...args) }),
      first: () => db.prepare(sql).get(...args),
    }) }),
  }) } };
  const send = (data, options = {}) => worker.fetch(new Request(
    "https://feedback.invalid" + (options.path ?? "/api/feedback"), {
      method: options.method ?? "POST",
      headers: { Origin: options.origin ?? origin, "Content-Type": "application/json", ...options.headers },
      body: data === undefined ? undefined : JSON.stringify(data),
    }), env);
  return { db, send };
};

test("write once, return stable receipt and preserve canonical context", async () => {
  const { db, send } = setup();
  const payload = valid();
  for (const expected of [201, 200]) {
    const res = await send(payload);
    assert.equal(res.status, expected);
    assert.deepEqual(await res.json(), { ok: true, id: payload.id });
    assert.equal(res.headers.get("Access-Control-Allow-Origin"), origin);
  }
  assert.equal((await send({ ...payload, title: payload.title + "更正" })).status, 409);
  const rows = db.prepare("SELECT * FROM feedback").all();
  assert.equal(rows.length, 1);
  assert.equal(rows[0].page, origin + "/ff14-raid-hub/#/raid/uwu/p3/sim");
  assert.deepEqual(Object.keys(rows[0]), ["id","created_at","kind","raid","phase","view","page","title","body","seed"]);
});

test("rejects reads, other browser origins, injected context and large or invalid input", async () => {
  const { db, send } = setup();
  assert.equal((await send(undefined, { method: "GET" })).status, 405);
  const cross = await send(valid(), { origin: "https://other.invalid" });
  assert.equal(cross.status, 403);
  assert.equal(cross.headers.get("Access-Control-Allow-Origin"), null);
  assert.equal((await send(undefined, { method: "OPTIONS", headers: {
    "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type",
  } })).status, 204);
  for (const invalid of [
    { phase: "p1" }, { website: "bot" }, { phase: "" }, { title: "短標題" },
    { kind: "guide" }, { page: "https://other.invalid" }, { id: "invalid" }, { raid: "__proto__" },
  ]) assert.equal((await send({ ...valid(), ...invalid })).status, 400, JSON.stringify(invalid));
  assert.equal((await send({ ...valid(), body: "甲".repeat(9000) })).status, 413);
  assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n, 0);
  assert.equal((await send({ ...valid(), kind: "website", raid: "", phase: "", view: "", seed: "" })).status, 201);
});

test("M5S accepts only released phase routes, for both guides and simulations", async () => {
  const { db, send } = setup();
  for (const phase of ["p1", "p2", "p3"]) {
    for (const view of ["guide", "sim"]) {
      const payload = { ...valid(), raid: "m5s", phase, view, kind: view, seed: view === "sim" ? "m5-seed" : "" };
      for (const expected of [201, 200]) {
        const response = await send(payload);
        assert.equal(response.status, expected);
        assert.deepEqual(await response.json(), { ok: true, id: payload.id });
      }
      const row = db.prepare("SELECT page,seed FROM feedback WHERE id=?").get(payload.id);
      assert.equal(row.page, origin + "/ff14-raid-hub/#/raid/m5s/" + phase + "/" + view);
      assert.equal(row.seed, payload.seed);
    }
  }
  for (const phase of ["p4", "P1", "../p1"]) {
    assert.equal((await send({ ...valid(), raid: "m5s", phase })).status, 400);
  }
  assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n, 6);
});

for (const [raid, count] of [["m6s",5], ["m7s",3], ["m8s",7], ["top",6]]) {
  test(raid + " accepts only released guide and sim phase paths", async () => {
    const { db, send } = setup();
    for (let i = 1; i <= count; i++) {
      const phase = "p" + i;
      for (const view of ["guide", "sim"]) {
        const payload = { ...valid(), raid, phase, view, kind: view, seed: view === "sim" ? raid + "-seed" : "" };
        for (const expected of [201,200]) {
          const response = await send(payload);
          assert.equal(response.status, expected);
          assert.deepEqual(await response.json(), { ok: true, id: payload.id });
        }
        const row = db.prepare("SELECT page,seed FROM feedback WHERE id=?").get(payload.id);
        assert.equal(row.page, origin + "/ff14-raid-hub/#/raid/" + raid + "/" + phase + "/" + view);
        assert.equal(row.seed, payload.seed);
      }
    }
    for (const phase of ["p0", "p" + (count+1), "P1", "../p1"]) {
      assert.equal((await send({ ...valid(), raid, phase })).status, 400);
    }
    assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n, count * 2);
  });
}

for (const [raid, phases] of [["dsr",["p1","p2","p3","p4","p45","p5","p6","p7"]],["fru",["p1","p2","p25","p3","p4","p5"]]]) {
  test(raid + " accepts only actual released guide and sim phases including transitions", async () => {
    const {db,send}=setup();
    for(const phase of phases)for(const view of ["guide","sim"]){
      const payload={...valid(),raid,phase,view,kind:view,seed:view==="sim"?raid+"-seed":""};
      for(const expected of [201,200]){
        const response=await send(payload);assert.equal(response.status,expected);
        assert.deepEqual(await response.json(),{ok:true,id:payload.id});
      }
      const row=db.prepare("SELECT page,seed FROM feedback WHERE id=?").get(payload.id);
      assert.equal(row.page,origin+"/ff14-raid-hub/#/raid/"+raid+"/"+phase+"/"+view);
      assert.equal(row.seed,payload.seed);
    }
    for(const phase of ["p0","p8","P1","../p1",raid==="dsr"?"p25":"p45"]){
      assert.equal((await send({...valid(),raid,phase})).status,400);
    }
    assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n,phases.length*2);
  });
}

test("the atomic cap still allows receipt replays", async () => {
  const { send } = setup();
  const payload = valid();
  assert.equal((await send(payload)).status, 201);
  for (let i = 0; i < 23; i++) assert.equal((await send(valid())).status, 201);
  assert.equal((await send(valid())).status, 429);
  assert.equal((await send(payload)).status, 200);
});

test("Workshop wishes use an isolated stable marker and existing private transport", async () => {
  const { workshopWishPayload, WISH_TITLE } = await import("../../src/lib/workshopWish.ts");
  const { db, send } = setup();
  const fields = workshopWishPayload("  璃娜  ", "  練習走位\n再試一次！  ", "");
  assert.deepEqual(fields, {
    kind: "website", raid: "", phase: "", view: "", seed: "",
    title: WISH_TITLE, body: JSON.stringify({ character: "璃娜", wish: "練習走位\n再試一次！" }), website: "",
  });
  const data = { id: crypto.randomUUID(), ...fields };
  for (const expected of [201, 200]) {
    const response = await send(data);
    assert.equal(response.status, expected);
    assert.deepEqual(await response.json(), { ok: true, id: data.id });
  }
  const rows = db.prepare("SELECT kind,raid,phase,view,page,title,body,seed FROM feedback").all();
  assert.equal(rows.length, 1);
  assert.deepEqual({ ...rows[0] }, {
    kind: "website", raid: "", phase: "", view: "", page: "", seed: "",
    title: WISH_TITLE, body: fields.body,
  });
  assert.equal((await send({ ...data, body: JSON.stringify({ character: "璃娜", wish: "不同願望" }) })).status, 409);
  const unrelated = valid();
  assert.equal((await send(unrelated)).status, 201);
  assert.equal(db.prepare("SELECT count(*) AS n FROM feedback WHERE kind='sim'").get().n, 1);
  assert.equal((await send(undefined, { method: "GET" })).status, 405);
  assert.equal((await send({ ...data, id: crypto.randomUUID(), website: "bot" })).status, 400);
});

test("Workshop wish payload requires both fields, validates bounds and preserves normalised Unicode", async () => {
  const { workshopWishPayload, NAME_LIMIT, WISH_LIMIT } = await import("../../src/lib/workshopWish.ts");
  for (const pair of [
    ["", "question"], ["  ", "question"], ["name", " "], ["a".repeat(NAME_LIMIT+1), "question"],
    ["name", "a".repeat(WISH_LIMIT+1)], ["a\nb", "question"], ["name\u202e", "question"],
    ["name", "wish\u0000"], ["name", "\ud800"],
  ]) assert.equal(workshopWishPayload(...pair, ""), null);
  const payload = workshopWishPayload("  Cafe\u0301  ", "line 1\r\nline 2 ✨", "");
  assert.deepEqual(JSON.parse(payload.body), {character:"Café",wish:"line 1\nline 2 ✨"});
  const maximal = workshopWishPayload("名".repeat(NAME_LIMIT), "\\".repeat(WISH_LIMIT), "");
  assert.ok(maximal.body.length <= 4000);
});

test("UCoB feedback accepts only five released phase routes", async () => {
 const {send}=setup(); for(const phase of ["p1","p2","p3","p4","p5"]) for(const view of ["guide","sim"]){
 const payload={...valid(),raid:"ucob",phase,view,kind:view,seed:view==="sim"?"ucob-seed":""};
 assert.equal((await send(payload)).status,201);
 } assert.equal((await send({...valid(),raid:"ucob",phase:"p6"})).status,400);
});

test("Heavyweight allows only actual live guides and movement packets", async () => {
  const guide = {"m9s": ["p1", "p2", "p3", "p4"], "m10s": ["p1", "p2", "p3", "p4", "p5"], "m11s": ["p1", "p2", "p3"], "m12s": ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"]};
  const sim = {"m9s": ["p1", "p2", "p3", "p4"], "m10s": ["p1", "p2", "p3", "p4", "p5"], "m11s": ["p1", "p2", "p3"], "m12s": ["p1", "p2", "p3", "p4", "p5", "p6", "p7", "p8"]};
  for (const [raid, ids] of Object.entries(guide)) {
    const {db,send}=setup();let accepted=0;
    for (const phase of ids) {
      assert.equal((await send({ ...valid(), raid, phase, view: "guide", kind: "guide", seed: "" })).status, 201);
      accepted++;
      const available = sim[raid].includes(phase);
      assert.equal((await send({ ...valid(), raid, phase, view: "sim", kind: "sim", seed: "" })).status, available ? 201 : 400);
      if (available) accepted++;
    }
    assert.equal((await send({ ...valid(), raid, phase: "p99" })).status, 400);
    assert.equal(db.prepare("SELECT count(*) AS n FROM feedback").get().n, accepted);
  }
});

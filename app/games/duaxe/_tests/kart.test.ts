/** Cơ chế kart: drift 3 cấp, đề-pa, hút gió, xuất phát turbo, vòng quay vật phẩm, turbo x3, con quay đuổi, cao su */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyStart,
  buildTrack,
  driftTier,
  drainEvents,
  DT,
  fireItem,
  KART,
  newRace,
  NO_INPUT,
  rollItem,
  rubberBand,
  stepHazards,
  stepKart,
  stepRace,
} from "../_lib/race";
import { TRACK_IDS } from "../_lib/tracks";

const human = (id: string, color = 0) => ({ id, name: id, color, bot: false });

/** Lái bám tim đường (nhìn trước 10 m) */
function follow(r: ReturnType<typeof newRace>, k: ReturnType<typeof newRace>["karts"][number]) {
  const t = r.track;
  const look = (k.idx + 10) % t.n;
  let d = Math.atan2(t.pz[look] - k.z, t.px[look] - k.x) - k.heading;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return { ...NO_INPUT, throttle: 1, steer: Math.max(-1, Math.min(1, d * 2.5)) };
}

/** Đặt xe tại mẫu i của đường, độ lệch ngang lat, nhìn theo chiều đường */
function place(r: ReturnType<typeof newRace>, k: ReturnType<typeof newRace>["karts"][number], i: number, lat = 0, lap = 0) {
  const t = r.track;
  i = ((i % t.n) + t.n) % t.n;
  k.x = t.px[i] - t.tz[i] * lat;
  k.z = t.pz[i] + t.tx[i] * lat;
  k.heading = Math.atan2(t.tz[i], t.tx[i]);
  k.idx = i;
  k.lat = lat;
  k.s = t.s[i];
  k.lap = lap;
}

test("drift: ba cấp theo thời gian tích, cấp càng cao tăng tốc càng lâu", () => {
  assert.equal(driftTier(0.5), 0);
  assert.equal(driftTier(1.0), 1);
  assert.equal(driftTier(2.0), 2);
  assert.equal(driftTier(3.0), 3);
  const boosts = KART.driftTiers.map((t) => t.boost);
  assert.ok(boosts[0] < boosts[1] && boosts[1] < boosts[2]);

  const r = newRace({ track: "khach", laps: 3, items: false, seed: 1, karts: [human("me")] });
  const me = r.karts[0];
  for (let i = 0; i < 90; i++) stepRace(r, { me: { ...NO_INPUT, throttle: 1 } });
  me.drift = 1;
  me.driftCharge = 2.8; // đủ cấp tím
  stepKart(r, me, { throttle: 1, steer: 0, drift: false, item: false }, []);
  assert.equal(me.drift, 0);
  assert.ok(Math.abs(me.boostT - KART.driftTiers[2].boost) < 0.05, `boost ${me.boostT}`);
});

test("đề-pa: mỗi đường có đề-pa nằm trên mặt đường; chạy qua thì được tăng tốc", () => {
  for (const id of TRACK_IDS) {
    const t = buildTrack(id);
    assert.equal(t.pads.length, t.def.pads ?? 3, `${id} thiếu đề-pa`);
    for (const p of t.pads) assert.ok(Math.abs(p.lat) + KART.padWidth / 2 <= t.half, `${id} đề-pa lòi ra lề`);
  }
  const r = newRace({ track: "ban", laps: 3, items: false, seed: 1, karts: [human("me")] });
  const me = r.karts[0];
  const pad = r.track.pads[0];
  place(r, me, pad.i - 3, pad.lat);
  me.speed = 15;
  let got = false;
  for (let i = 0; i < 30 && !got; i++) {
    stepKart(r, me, { ...NO_INPUT, throttle: 1 }, []);
    got = drainEvents(r).some((e) => e.type === "pad");
  }
  assert.ok(got, "không ăn đề-pa");
  assert.ok(me.boostT > 0.5);
});

test("hút gió: bám sát sau xe khác đủ lâu thì được đẩy, chạy một mình thì không", () => {
  const r = newRace({ track: "ban", laps: 3, items: false, seed: 1, karts: [human("me")] });
  const me = r.karts[0];
  place(r, me, 40, 0);
  me.speed = KART.maxSpeed;
  let drafted = false;
  for (let i = 0; i < Math.ceil(KART.draftNeed / DT) + 5 && !drafted; i++) {
    // xe phía trước luôn cách 7 m
    const ahead = { x: me.x + Math.cos(me.heading) * 7, z: me.z + Math.sin(me.heading) * 7 };
    stepKart(r, me, follow(r, me), [ahead]);
    drafted = drainEvents(r).some((e) => e.type === "draft");
  }
  assert.ok(drafted, "không hút gió");

  const r2 = newRace({ track: "ban", laps: 3, items: false, seed: 1, karts: [human("me")] });
  const solo = r2.karts[0];
  place(r2, solo, 40, 0);
  solo.speed = KART.maxSpeed;
  for (let i = 0; i < 120; i++) stepKart(r2, solo, follow(r2, solo), []);
  assert.ok(!drainEvents(r2).some((e) => e.type === "draft"));
});

test("xuất phát: giữ ga đúng lúc → turbo; giữ quá sớm → chết máy; không giữ → bình thường", () => {
  const mk = () => newRace({ track: "ban", laps: 3, items: false, seed: 1, karts: [human("me")] });
  const good = mk();
  applyStart(good, good.karts[0], -0.4);
  assert.ok(good.karts[0].boostT >= KART.startBoost - 1e-6);

  const early = mk();
  applyStart(early, early.karts[0], -2.5);
  const k = early.karts[0];
  assert.ok(k.stallT > 0);
  const x0 = k.x;
  const z0 = k.z;
  for (let i = 0; i < 20; i++) stepKart(early, k, { ...NO_INPUT, throttle: 1 }, []);
  assert.ok(Math.hypot(k.x - x0, k.z - z0) < 0.05, "chết máy mà vẫn chạy");

  const none = mk();
  applyStart(none, none.karts[0], null);
  assert.equal(none.karts[0].boostT, 0);
  assert.equal(none.karts[0].stallT, 0);
});

test("vòng quay vật phẩm: vừa nhặt chưa dùng được, quay xong mới dùng", () => {
  const r = newRace({ track: "ban", laps: 3, items: true, seed: 5, karts: [human("me")] });
  const me = r.karts[0];
  const box = r.track.boxes[0];
  me.x = box.x;
  me.z = box.z;
  me.speed = 0;
  stepKart(r, me, NO_INPUT, []);
  assert.ok(me.item && me.rollT > 0);
  const item = me.item;
  // nhấn dùng ngay: không có tác dụng
  stepKart(r, me, { ...NO_INPUT, item: true }, []);
  stepKart(r, me, NO_INPUT, []);
  assert.equal(me.item, item);
  for (let i = 0; i < Math.ceil(KART.rollTime / DT) + 2; i++) stepKart(r, me, NO_INPUT, []);
  stepKart(r, me, { ...NO_INPUT, item: true }, []);
  assert.ok(me.item === null || me.item === "triple", "quay xong mà không dùng được");
});

test("turbo x3: dùng được đúng ba lần", () => {
  const r = newRace({ track: "ban", laps: 3, items: true, seed: 1, karts: [human("me")] });
  const me = r.karts[0];
  me.item = "triple";
  me.itemCount = 3;
  for (let i = 0; i < 3; i++) {
    assert.equal(me.item, "triple");
    me.boostT = 0;
    fireItem(r, me);
    assert.ok(me.boostT > 0);
  }
  assert.equal(me.item, null);
  assert.equal(me.itemCount, 0);
});

test("con quay đuổi: chạy theo đường tới xe ngay phía trên và hạ gục xe đó", () => {
  const r = newRace({ track: "ban", laps: 3, items: true, seed: 2, karts: [human("a"), human("b", 1), human("c", 2)] });
  const [a, b, c] = r.karts;
  place(r, a, 10, 0);
  place(r, b, 90, 2); // ngay trên a (cách ~80 m, qua cua)
  place(r, c, 160, -2); // dẫn đầu
  a.item = "homing";
  fireItem(r, a);
  const h = r.hazards[0];
  assert.equal(h.kind, "homing");
  assert.equal(h.target, "b", "phải nhắm xe ngay phía trên");
  let hit = false;
  for (let i = 0; i < 60 * 5 && !hit; i++) {
    r.time += DT;
    stepHazards(r, new Set(["a", "b", "c"]));
    hit = b.spinT > 0;
  }
  assert.ok(hit, "con quay không trúng mục tiêu");
  assert.equal(c.spinT, 0, "trúng nhầm xe dẫn đầu");
  assert.equal(a.spinT, 0, "quay lại trúng người ném");
});

test("rút vật phẩm: xe dẫn đầu không bao giờ được con quay đuổi / turbo x3", () => {
  let rng = 0;
  const seq = () => ((rng = (rng * 9301 + 49297) % 233280), rng / 233280);
  for (let i = 0; i < 2000; i++) {
    const it = rollItem(0, 8, seq);
    assert.ok(it !== "homing" && it !== "triple", `dẫn đầu được ${it}`);
  }
});

test("cao su: máy tụt sau người thì nhanh hơn, vượt xa thì chậm lại, có giới hạn", () => {
  const r = newRace({ track: "ban", laps: 3, items: false, seed: 1, karts: [human("me"), { id: "b", name: "b", color: 1, bot: true, skill: 1 }] });
  const [me, b] = r.karts;
  place(r, me, 200, 0, 1);
  place(r, b, 10, 0, 0);
  const behind = rubberBand(r, b);
  place(r, b, 100, 0, 2);
  const ahead = rubberBand(r, b);
  assert.ok(behind > 1 && behind <= 1.09);
  assert.ok(ahead < 1 && ahead >= 0.93);
});

test("máy giỏi biết drift ở cua (và vẫn về đích)", () => {
  const r = newRace({ track: "bep", laps: 1, items: false, seed: 4, karts: [{ id: "b", name: "b", color: 0, bot: true, skill: 1 }] });
  let drifted = false;
  for (let i = 0; i < 60 * 80 && r.karts[0].finish === null; i++) {
    stepRace(r, {});
    if (r.karts[0].drift !== 0) drifted = true;
  }
  assert.ok(drifted, "máy không drift lần nào");
  assert.ok(r.karts[0].finish !== null, "máy drift rồi kẹt");
});

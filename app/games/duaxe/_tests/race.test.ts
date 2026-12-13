import { test } from "node:test";
import assert from "node:assert/strict";
import { buildTrack, DT, hitKart, KART, newRace, NO_INPUT, project, standings, stepHazards, stepRace, drainEvents, fireItem, type RaceEvent } from "../_lib/race";
import { TRACK_IDS } from "../_lib/tracks";

const bots = (n: number, skill = 1) => Array.from({ length: n }, (_, i) => ({ id: `b${i}`, name: `Máy ${i}`, color: i, bot: true, skill }));

test("đường đua: khép kín, đủ dài, mặt đường không tự chồng lên nhau", () => {
  for (const id of TRACK_IDS) {
    const t = buildTrack(id);
    assert.ok(t.length > 250 && t.length < 600, `${id} dài ${t.length.toFixed(0)}`);
    // hai đoạn cách xa nhau theo quãng đường thì phải cách xa nhau trong không gian (không đè lên nhau)
    let minGap = Infinity;
    for (let i = 0; i < t.n; i += 2)
      for (let j = i + 2; j < t.n; j += 2) {
        const along = Math.min(j - i, t.n - (j - i));
        if (along < 40) continue;
        minGap = Math.min(minGap, Math.hypot(t.px[i] - t.px[j], t.pz[i] - t.pz[j]));
      }
    assert.ok(minGap > t.def.width + KART.rough * 2 + 2, `${id} hai đoạn quá gần: ${minGap.toFixed(1)}`);
    assert.equal(t.boxes.length, t.def.boxRows.length * 4);
  }
});

test("chiếu lên tim đường: điểm trên tim có độ lệch ~0, lệch trái dương", () => {
  const t = buildTrack("ban");
  const p = project(t, t.px[50], t.pz[50]);
  assert.equal(p.idx, 50);
  assert.ok(Math.abs(p.lat) < 0.01);
  const q = project(t, t.px[50] - t.tz[50] * 3, t.pz[50] + t.tx[50] * 3, 50);
  assert.ok(Math.abs(q.lat - 3) < 0.2, `lat ${q.lat}`);
});

for (const id of TRACK_IDS)
  test(`máy lái chạy hết 2 vòng ${id} trong thời gian hợp lý, không kẹt tường`, () => {
    const r = newRace({ track: id, laps: 2, items: false, seed: 3, karts: bots(4) });
    let t = 0;
    while (r.karts.some((k) => k.finish === null) && t < 150) {
      stepRace(r, {});
      t += DT;
    }
    for (const k of r.karts) assert.ok(k.finish !== null, `${k.id} chưa về đích sau ${t.toFixed(0)}s (vòng ${k.lap})`);
    const lapTime = Math.max(...r.karts.map((k) => k.finish!)) / 2;
    assert.ok(lapTime > 10 && lapTime < 45, `${id}: ${lapTime.toFixed(1)}s/vòng`);
  });

test("xe người chơi: ga thì chạy, đi qua vạch thì tăng vòng, đủ vòng thì về đích", () => {
  const r = newRace({ track: "ban", laps: 1, items: false, seed: 1, karts: [{ id: "me", name: "Tôi", color: 0, bot: false }] });
  const me = r.karts[0];
  assert.equal(me.lap, -1);
  const ev: RaceEvent[] = [];
  // tự lái bằng chính máy lái để đi đúng đường, nhưng xe là của người
  for (let i = 0; i < 60 * 60 && me.finish === null; i++) {
    const k = me;
    const look = (k.idx + 10) % r.track.n;
    const want = Math.atan2(r.track.pz[look] - k.z, r.track.px[look] - k.x);
    let d = want - k.heading;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    stepRace(r, { me: { throttle: 1, steer: Math.max(-1, Math.min(1, d * 2.5)), drift: false, item: false } });
    ev.push(...drainEvents(r));
  }
  assert.ok(me.finish !== null, "chưa về đích");
  assert.ok(ev.some((e) => e.type === "finish" && e.kart === "me"));
});

test("drift tích đủ lâu rồi nhả thì được tăng tốc", () => {
  const r = newRace({ track: "khach", laps: 3, items: false, seed: 1, karts: [{ id: "me", name: "Tôi", color: 0, bot: false }] });
  const me = r.karts[0];
  for (let i = 0; i < 90; i++) stepRace(r, { me: { ...NO_INPUT, throttle: 1 } });
  assert.ok(me.speed > KART.driftMin);
  // drift về phía giữa đường (xe xuất phát lệch một bên), rồi lái ngược để giữ hướng
  const dir = me.lat > 0 ? -1 : 1;
  stepRace(r, { me: { throttle: 1, steer: 0.8 * dir, drift: true, item: false } });
  assert.equal(me.drift, dir);
  for (let i = 0; i < 70; i++) stepRace(r, { me: { throttle: 1, steer: -0.6 * dir, drift: true, item: false } });
  assert.equal(me.drift, dir, "drift bị huỷ (đâm tường?)");
  stepRace(r, { me: { throttle: 1, steer: 0, drift: false, item: false } });
  assert.equal(me.drift, 0);
  assert.ok(me.boostT > 0, "không được tăng tốc sau drift");
});

test("vật phẩm: bóng nước ném về phía trước trúng xe thì xe xoay; khiên đỡ được một lần", () => {
  const r = newRace({ track: "ban", laps: 3, items: true, seed: 2, karts: [{ id: "a", name: "A", color: 0, bot: false }, { id: "b", name: "B", color: 1, bot: false }] });
  const [a, b] = r.karts;
  // đặt b đứng ngay trước a trên đường
  const i = (a.idx + 12) % r.track.n;
  b.x = r.track.px[i];
  b.z = r.track.pz[i];
  b.idx = i;
  a.heading = Math.atan2(b.z - a.z, b.x - a.x);
  a.item = "balloon";
  fireItem(r, a);
  assert.equal(r.hazards.length, 1);
  let hit = false;
  for (let k = 0; k < 120 && !hit; k++) {
    r.time += DT;
    stepHazards(r, new Set(["a", "b"]));
    hit = b.spinT > 0;
  }
  assert.ok(hit, "bóng nước không trúng");
  b.spinT = 0;
  b.shieldT = 3;
  assert.equal(hitKart(r, b), false);
  assert.equal(b.shieldT, 0);
  assert.equal(hitKart(r, b), true);
});

test("hộp quà: chạy qua thì có vật phẩm, hộp tạm biến mất", () => {
  const r = newRace({ track: "ban", laps: 3, items: true, seed: 5, karts: [{ id: "me", name: "Tôi", color: 0, bot: false }] });
  const me = r.karts[0];
  const box = r.track.boxes[0];
  me.x = box.x - 0.5;
  me.z = box.z;
  me.idx = project(r.track, me.x, me.z).idx;
  stepRace(r, {});
  assert.ok(me.item, "không nhận được vật phẩm");
  assert.ok(r.boxReady[0] > r.time);
});

test("xếp hạng theo quãng đường; xe về đích trước đứng trên", () => {
  const r = newRace({ track: "bep", laps: 2, items: false, seed: 9, karts: bots(3) });
  for (let i = 0; i < 60 * 20; i++) stepRace(r, {});
  const s = standings(r);
  for (let i = 1; i < s.length; i++) assert.ok(s[i - 1].lap * r.track.length + s[i - 1].s >= s[i].lap * r.track.length + s[i].s);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { apply, newGame, step, type GTState } from "../_lib/game";
import { mirrorEvent, mirrorState } from "../_lib/online";

const run = (s: GTState, n: number) => {
  for (let i = 0; i < n; i++) step(s);
};

/** Trận đang giao tranh: hai bên ra quân, xây tháp, đánh nhau giữa sân */
function battle(): GTState {
  const s = newGame();
  for (const side of [0, 1] as const) {
    s.sides[side].gold = 5000;
    apply(s, side, { kind: "tower", slot: 0, type: 1 });
    for (const unit of [0, 1, 0, 2]) apply(s, side, { kind: "train", unit });
  }
  apply(s, 1, { kind: "train", unit: 0 });
  run(s, 60 * 14);
  return s;
}

/** Làm tròn mọi số (bỏ sai số dấu phẩy động khi tính W - (W - x)) */
const rounded = (v: unknown) =>
  JSON.parse(
    JSON.stringify(v, (_k, x) =>
      typeof x === "number" ? Math.round(x * 1e6) / 1e6 : x,
    ),
  );

test("lật hai lần ra đúng trận ban đầu", () => {
  const s = battle();
  assert.ok(s.units.length > 3);
  assert.deepEqual(rounded(mirrorState(mirrorState(s))), rounded(s));
});

test("lật đổi phe, đổi chủ thành và toạ độ, không sửa bản gốc", () => {
  const s = battle();
  const before = JSON.stringify(s);
  const m = mirrorState(s);
  assert.equal(JSON.stringify(s), before);
  assert.equal(m.sides[0].gold, s.sides[1].gold);
  const u = s.units[0];
  const mu = m.units.find((x) => x.id === u.id)!;
  assert.equal(mu.side, u.side === 0 ? 1 : 0);
  assert.ok(Math.abs(mu.x + u.x - 1800) < 1e-9);
  const ev = mirrorEvent({
    type: "die",
    id: 1,
    side: 0,
    x: 100,
    era: 0,
    kind: 0,
    gold: 5,
  });
  assert.deepEqual(ev, {
    type: "die",
    id: 1,
    side: 1,
    x: 1700,
    era: 0,
    kind: 0,
    gold: 5,
  });
});

test("máy khách tự mô phỏng trên trận lật bám sát chủ phòng giữa hai lần nhận", () => {
  const host = battle();
  const guest = mirrorState(host);
  // ~3 lần nhận trạng thái (200 ms) mà không có bản cập nhật nào
  run(host, 12);
  run(guest, 12);
  const expect = mirrorState(host);
  assert.equal(guest.units.length, expect.units.length);
  for (const u of guest.units) {
    const e = expect.units.find((x) => x.id === u.id);
    assert.ok(e, `thiếu quân ${u.id}`);
    assert.ok(Math.abs(u.x - e.x) < 3, `quân ${u.id} lệch ${u.x - e.x}px`);
    assert.ok(Math.abs(u.hp - e.hp) <= e.maxHp * 0.35);
  }
  assert.ok(Math.abs(guest.sides[0].gold - expect.sides[0].gold) < 1e-6);
});

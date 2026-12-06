import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ERAS,
  FORGE_BONUS,
  MATCH_TIME,
  MAX_QUEUE,
  SLOT_COST,
  START_GOLD,
  START_SLOTS,
  TOWER_SLOTS,
} from "../_lib/data";
import {
  apply,
  momentumOf,
  newGame,
  spawnX,
  step,
  towerCost,
  type GTEvent,
  type GTState,
  type Side,
} from "../_lib/game";
import { botDecide, mulberry32, setupBot, type GTLevel } from "../_lib/bot";

const run = (s: GTState, sec: number) => {
  const ev: GTEvent[] = [];
  for (let i = 0; i < Math.round(sec * 60); i++) ev.push(...step(s));
  return ev;
};

test("luyện quân trừ vàng, ra quân sau thời gian luyện", () => {
  const s = newGame();
  const def = ERAS[0].units[0];
  assert.deepEqual(apply(s, 0, { kind: "train", unit: 0 }), { ok: true });
  assert.ok(Math.abs(s.sides[0].gold - (START_GOLD - def.cost)) < 1e-9);
  run(s, def.train - 0.1);
  assert.equal(s.units.length, 0);
  const ev = run(s, 0.2);
  assert.equal(s.units.length, 1);
  assert.ok(ev.some((e) => e.type === "spawn"));
  assert.equal(s.units[0].x > spawnX(0) - 1, true);
});

test("hàng chờ tối đa và thiếu vàng", () => {
  const s = newGame();
  s.sides[0].gold = 10_000;
  for (let i = 0; i < MAX_QUEUE; i++)
    assert.equal(apply(s, 0, { kind: "train", unit: 0 }).ok, true);
  assert.deepEqual(apply(s, 0, { kind: "train", unit: 0 }), {
    ok: false,
    error: "queue",
  });
  const p = newGame();
  p.sides[1].gold = 5;
  assert.deepEqual(apply(p, 1, { kind: "train", unit: 2 }), {
    ok: false,
    error: "gold",
  });
});

test("hai đạo quân gặp nhau giữa trận, hạ địch được vàng + uy danh", () => {
  const s = newGame();
  s.sides[0].gold = s.sides[1].gold = 1000;
  apply(s, 0, { kind: "train", unit: 2 }); // voi chiến
  apply(s, 1, { kind: "train", unit: 0 }); // lính giáo
  const g0 = s.sides[0].gold;
  const ev = run(s, 40);
  const die = ev.find((e) => e.type === "die");
  assert.ok(die && die.side === 1, "lính giáo phải bị voi hạ");
  assert.equal(s.sides[0].kills, 1);
  assert.ok(s.sides[0].xp >= ERAS[0].units[0].cost);
  assert.ok(s.sides[0].gold > g0 + ERAS[0].units[0].cost); // thưởng + thu nhập
});

test("lên thời đại cần uy danh, máu thành tăng theo", () => {
  const s = newGame();
  assert.deepEqual(apply(s, 0, { kind: "era" }), { ok: false, error: "xp" });
  s.sides[0].xp = ERAS[0].xpNext;
  s.sides[0].hp = 100;
  assert.deepEqual(apply(s, 0, { kind: "era" }), { ok: true });
  assert.equal(s.sides[0].era, 1);
  assert.equal(s.sides[0].maxHp, ERAS[1].baseHp);
  assert.equal(s.sides[0].hp, 100 + ERAS[1].baseHp - ERAS[0].baseHp);
});

test("tháp canh bắn quân địch, nâng cấp tháp được trừ hoàn lại", () => {
  const s = newGame();
  s.sides[0].gold = 5000;
  assert.equal(apply(s, 0, { kind: "tower", slot: 0 }).ok, true);
  s.sides[1].gold = 1000;
  apply(s, 1, { kind: "train", unit: 0 });
  const ev = run(s, 60);
  assert.ok(ev.some((e) => e.type === "shoot" && e.side === 0));
  assert.ok(s.sides[0].kills >= 1);
  s.sides[0].era = 1;
  assert.equal(
    towerCost(s.sides[0], 0),
    ERAS[1].towers[0].cost - Math.floor(ERAS[0].towers[0].cost / 2),
  );
});

test("ô tháp: lúc đầu 1 ô, mua thêm tới 4; ô chưa mở không xây được", () => {
  const s = newGame();
  const me = s.sides[0];
  me.gold = 100_000;
  assert.equal(me.slots, START_SLOTS);
  assert.deepEqual(apply(s, 0, { kind: "tower", slot: 1 }), {
    ok: false,
    error: "locked",
  });
  for (let i = START_SLOTS; i < TOWER_SLOTS; i++) {
    const g = me.gold;
    assert.equal(apply(s, 0, { kind: "slot" }).ok, true);
    assert.equal(g - me.gold, SLOT_COST[i - START_SLOTS]);
  }
  assert.deepEqual(apply(s, 0, { kind: "slot" }), { ok: false, error: "max" });
  assert.equal(apply(s, 0, { kind: "tower", slot: 3, type: 2 }).ok, true);
  assert.equal(s.sides[0].towers[3]?.type, 2);
});

test("ba loại tháp: đổi loại được trừ hoàn lại, xây lại đúng loại cũ thì báo tối đa", () => {
  const s = newGame();
  s.sides[0].gold = 10_000;
  apply(s, 0, { kind: "tower", slot: 0, type: 1 });
  assert.deepEqual(apply(s, 0, { kind: "tower", slot: 0, type: 1 }), {
    ok: false,
    error: "max",
  });
  assert.equal(
    towerCost(s.sides[0], 0, 2),
    ERAS[0].towers[2].cost - Math.floor(ERAS[0].towers[1].cost / 2),
  );
  // tháp bắn nhanh vẫn hạ được quân
  s.sides[1].gold = 1000;
  apply(s, 1, { kind: "train", unit: 0 });
  run(s, 60);
  assert.ok(s.sides[0].kills >= 1);
});

test("tuyệt kỹ thời đại: phải chờ hồi, quét sạch quân địch nhẹ, không đánh thành", () => {
  const s = newGame();
  assert.deepEqual(apply(s, 0, { kind: "special" }), {
    ok: false,
    error: "cooldown",
  });
  s.sides[0].specialCd = 0;
  s.sides[1].gold = 1000;
  for (let i = 0; i < 4; i++) apply(s, 1, { kind: "train", unit: 0 });
  run(s, 14);
  const before = s.units.filter((u) => u.side === 1).length;
  assert.ok(before >= 3);
  const hp = s.sides[1].hp;
  const ev: GTEvent[] = [];
  assert.equal(apply(s, 0, { kind: "special" }, ev).ok, true);
  assert.ok(ev.some((e) => e.type === "special"));
  assert.ok(s.sides[0].specialCd > 0);
  run(s, 3.5);
  assert.ok(s.units.filter((u) => u.side === 1).length < before);
  assert.equal(s.sides[1].hp, hp);
});

test("hết giờ: phân thắng theo % máu thành", () => {
  const s = newGame();
  s.sides[1].hp = s.sides[1].maxHp - 1;
  s.t = MATCH_TIME - 0.001;
  const ev = step(s);
  assert.equal(s.ended, "time");
  assert.equal(s.winner, 0);
  assert.ok(ev.some((e) => e.type === "over"));
  assert.deepEqual(apply(s, 0, { kind: "drum" }), { ok: false, error: "over" });
});

test("rèn binh khí tăng máu quân luyện sau đó", () => {
  const s = newGame();
  s.sides[0].gold = 10_000;
  assert.equal(apply(s, 0, { kind: "forge" }).ok, true);
  apply(s, 0, { kind: "train", unit: 0 });
  run(s, 2);
  assert.ok(
    Math.abs(s.units[0].maxHp - ERAS[0].units[0].hp * (1 + FORGE_BONUS)) < 1e-9,
  );
});

test("khí thế: quân tiến sâu đánh mạnh hơn; địch vây cổng thì không ra quân được", () => {
  const near = momentumOf({ side: 0, x: spawnX(0) });
  const deep = momentumOf({ side: 0, x: spawnX(1) });
  assert.ok(near < 1.05 && deep > near + 1);
  const s = newGame();
  s.sides[0].gold = 1000;
  apply(s, 0, { kind: "train", unit: 0 });
  s.units.push({
    id: 999,
    side: 1,
    era: 0,
    kind: 2,
    x: spawnX(0) + 20,
    hp: 1e9,
    maxHp: 1e9,
    mul: 1,
    cd: 99,
    attacking: false,
    lastHit: -9,
    walked: 0,
  });
  run(s, 3);
  assert.equal(s.units.filter((u) => u.side === 0).length, 0);
  assert.equal(s.sides[0].queue.length, 1);
});

test("cấp máy cao được ưu thế khởi đầu", () => {
  const s = newGame();
  setupBot(s, 1, "master");
  assert.ok(
    s.sides[1].gold > s.sides[0].gold &&
      s.sides[1].forge > 0 &&
      s.sides[1].incomeMul > 1,
  );
});

test("trống trận có thời gian hồi", () => {
  const s = newGame();
  assert.equal(apply(s, 0, { kind: "drum" }).ok, true);
  assert.deepEqual(apply(s, 0, { kind: "drum" }), {
    ok: false,
    error: "cooldown",
  });
});

test("quân đánh vào thành tới khi sập -> có người thắng", () => {
  const s = newGame();
  s.sides[0].gold = 10_000;
  s.sides[1].hp = 50;
  apply(s, 0, { kind: "train", unit: 0 });
  const ev = run(s, 90);
  assert.equal(s.winner, 0);
  assert.ok(ev.some((e) => e.type === "over"));
});

for (const [a, b] of [
  ["hard", "easy"],
  ["normal", "normal"],
  ["easy", "normal"],
  ["expert", "hard"],
  ["master", "expert"],
] as [GTLevel, GTLevel][]) {
  test(`máy ${a} vs máy ${b}: trận kết thúc, tất định`, () => {
    const play = (seed: number) => {
      const s = newGame();
      setupBot(s, 0, a);
      setupBot(s, 1, b);
      const r = [mulberry32(seed), mulberry32(seed + 1)];
      const lv = [a, b];
      let eraMax = 0;
      for (let i = 0; i < 60 * 60 * 21 && !s.ended; i++) {
        if (i % 30 === 0)
          for (const side of [0, 1] as Side[]) {
            const c = botDecide(s, side, lv[side], r[side]);
            if (c) apply(s, side, c);
          }
        step(s);
        eraMax = Math.max(eraMax, s.sides[0].era, s.sides[1].era);
      }
      return { winner: s.winner, ended: s.ended, t: Math.round(s.t), eraMax };
    };
    const x = play(7);
    assert.deepEqual(play(7), x);
    assert.notEqual(x.ended, null, `trận không kết thúc: ${JSON.stringify(x)}`);
    if (a === "hard") assert.equal(x.winner, 0);
    if (a === "easy") assert.equal(x.winner, 1);
    if (a === "expert" || a === "master") assert.equal(x.winner, 0);
    console.log(`  ${a} vs ${b}:`, x);
  });
}

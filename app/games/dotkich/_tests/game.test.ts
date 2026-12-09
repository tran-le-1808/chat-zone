import { test } from "node:test";
import assert from "node:assert/strict";
import {
  NO_INPUT,
  groundY,
  newGame,
  nextLevel,
  step,
  WEAPONS,
  type GameState,
  type Input,
} from "../_lib/game";
import { LEVELS } from "../_lib/levels";

const run = (s: GameState, n: number, inp: Partial<Input> = {}) => {
  const i = { ...NO_INPUT, ...inp };
  for (let k = 0; k < n; k++) step(s, i);
};
/** bấm 1 phím (nhấn rồi thả) */
const tap = (s: GameState, key: keyof Input, extra: Partial<Input> = {}) => {
  step(s, { ...NO_INPUT, ...extra, [key]: true });
  step(s, { ...NO_INPUT, ...extra });
};

test("người chơi đứng trên đất, chạy sang phải, máy quay đi theo và không lùi", () => {
  const s = newGame(0, 430, 7);
  run(s, 30);
  assert.ok(s.player.onGround);
  assert.equal(s.player.y, groundY(s.lv, s.player.x));
  run(s, 240, { right: true });
  assert.ok(s.player.x > 300, `x=${s.player.x}`);
  const cam = s.camX;
  assert.ok(cam > 0);
  run(s, 120, { left: true });
  assert.equal(s.camX, cam, "máy quay không lùi");
  assert.ok(s.player.x >= s.camX + 6, "không ra khỏi mép trái");
});

test("nhảy: lên rồi rơi về đất; thả nút sớm nhảy thấp hơn", () => {
  const a = newGame(0, 430, 1);
  run(a, 20);
  const y0 = a.player.y;
  step(a, { ...NO_INPUT, jump: true });
  let top = y0;
  for (let i = 0; i < 80; i++) {
    step(a, { ...NO_INPUT, jump: true });
    top = Math.min(top, a.player.y);
  }
  assert.ok(y0 - top > 40, `cao ${y0 - top}`);
  assert.ok(a.player.onGround);
  const b = newGame(0, 430, 1);
  run(b, 20);
  tap(b, "jump");
  let topB = y0;
  for (let i = 0; i < 80; i++) {
    step(b, NO_INPUT);
    topB = Math.min(topB, b.player.y);
  }
  assert.ok(y0 - topB < y0 - top, "nhảy ngắn thấp hơn");
});

test("bắn hạ lính: được điểm, đếm số hạ", () => {
  const s = newGame(0, 430, 3);
  run(s, 20);
  s.enemies.push({
    id: 999,
    kind: "soldier",
    x: s.player.x + 80,
    y: groundY(s.lv, s.player.x + 80),
    vx: 0,
    vy: 0,
    w: 14,
    h: 26,
    hp: 2,
    maxHp: 2,
    facing: -1,
    onGround: true,
    cd: 99,
    t: 0,
    baseY: 0,
    actT: 0,
    dead: false,
    deadT: 0,
    hitT: 0,
    warm: 99,
  });
  for (let i = 0; i < 40; i++) tap(s, "fire");
  assert.ok(s.kills >= 1);
  assert.ok(s.score >= 100);
});

test("đứng sát kẻ địch thì chém dao (3 sát thương, không tốn đạn)", () => {
  const s = newGame(0, 430, 3);
  run(s, 20);
  s.player.weapon = "mg";
  s.player.ammo = 10;
  s.enemies.push({
    id: 998,
    kind: "grenadier",
    x: s.player.x + 12,
    y: s.player.y,
    vx: 0,
    vy: 0,
    w: 14,
    h: 26,
    hp: 3,
    maxHp: 3,
    facing: -1,
    onGround: true,
    cd: 99,
    t: 0,
    baseY: 0,
    actT: 0,
    dead: false,
    deadT: 0,
    hitT: 0,
    warm: 99,
  });
  tap(s, "fire");
  assert.ok(s.enemies.find((e) => e.id === 998)!.dead);
  assert.equal(s.player.ammo, 10);
});

test("lựu đạn: giảm số lựu đạn, nổ khi chạm đất", () => {
  const s = newGame(0, 430, 5);
  run(s, 20);
  const g = s.player.grenades;
  tap(s, "grenade");
  assert.equal(s.player.grenades, g - 1);
  let exploded = false;
  for (let i = 0; i < 120 && !exploded; i++) {
    step(s, NO_INPUT);
    exploded = s.events.some((e) => e.type === "explode");
  }
  assert.ok(exploded);
});

test("cứu con tin: được điểm và rơi đồ; nhặt súng máy thì đổi súng & có đạn", () => {
  const s = newGame(0, 430, 2);
  const h = s.hostages[0];
  s.player.x = h.x - 30;
  run(s, 20);
  run(s, 60, { right: true });
  assert.equal(h.state === "tied", false);
  assert.equal(s.rescued, 1);
  run(s, 60, { left: true });
  run(s, 60, { right: true });
  assert.equal(s.player.weapon, "mg");
  assert.ok(s.player.ammo > 0 && s.player.ammo <= WEAPONS.mg.ammo);
});

test("xe tăng: ngồi xuống cạnh xe để vào, bấm thoát để ra", () => {
  const s = newGame(0, 430, 4);
  const t = s.tanks[0];
  s.player.x = t.x;
  s.camX = t.x - 100;
  run(s, 30);
  run(s, 5, { down: true });
  assert.equal(s.player.tank, t.id);
  run(s, 30, { right: true });
  assert.ok(t.x > s.lv.tanks[0]);
  tap(s, "exit");
  assert.equal(s.player.tank, -1);
  assert.equal(t.occupied, false);
});

test("hết máu thì mất mạng; hết mạng thì thua", () => {
  const s = newGame(0, 430, 6);
  run(s, 20);
  s.player.lives = 1;
  s.player.hp = 1;
  s.player.inv = 0;
  s.bullets.push({
    id: 1,
    from: "e",
    kind: "eBullet",
    x: s.player.x,
    y: s.player.y - 10,
    vx: 0,
    vy: 0,
    dmg: 1,
    life: 1,
    grav: 0,
    blast: 0,
    pierce: false,
    hit: [],
    r: 2,
    homing: false,
  });
  run(s, 2);
  assert.ok(s.player.dead);
  run(s, 200);
  assert.equal(s.status, "over");
});

test("đi hết màn: máy quay khoá, trùm xuất hiện; hạ trùm thì qua màn, giữ điểm & mạng", () => {
  const s = newGame(0, 430, 8);
  s.player.inv = 1e9; // bất tử để chạy thẳng tới cuối màn
  // chạy + nhảy qua các bậc cao
  for (let i = 0; i < 60 * 90 && !s.boss; i++)
    step(s, { ...NO_INPUT, right: true, jump: i % 40 < 20 });
  assert.ok(s.locked && s.boss, "có trùm");
  assert.equal(s.boss!.kind, "crab");
  run(s, 120);
  s.boss!.hp = 1;
  s.player.weapon = "pistol";
  for (let i = 0; i < 200 && !s.boss!.dead; i++) {
    s.player.aimX = 1;
    tap(s, "fire", { right: true });
  }
  assert.ok(s.boss!.dead, "trùm bị hạ");
  run(s, 60 * 4);
  assert.equal(s.status, "clear");
  const score = s.score;
  const n = nextLevel(s, 430, 9);
  assert.equal(n.level, 1);
  assert.equal(n.score, score);
  assert.equal(n.lv.boss, "gunship");
});

test("3 màn đều có trùm khác nhau và địa hình liền mạch tới hết màn", () => {
  assert.equal(LEVELS.length, 3);
  assert.deepEqual(
    LEVELS.map((l) => l.boss),
    ["crab", "gunship", "walker"],
  );
  for (const lv of LEVELS) {
    for (let i = 1; i < lv.ground.length; i++)
      assert.equal(lv.ground[i][0], lv.ground[i - 1][1], `${lv.name} hở đất`);
    assert.ok(lv.ground[lv.ground.length - 1][1] >= lv.length);
    for (const sp of lv.spawns) assert.ok(sp.at < lv.length);
  }
});

test("mô phỏng giống hệt nhau với cùng hạt giống", () => {
  const play = () => {
    const s = newGame(1, 430, 42);
    for (let i = 0; i < 1200; i++)
      step(s, {
        ...NO_INPUT,
        right: i % 90 < 70,
        fire: i % 6 < 3,
        jump: i % 50 === 0,
      });
    return JSON.stringify([
      s.player.x,
      s.score,
      s.kills,
      s.enemies.length,
      s.bullets.length,
    ]);
  };
  assert.equal(play(), play());
});

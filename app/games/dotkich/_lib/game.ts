/**
 * ĐỘT KÍCH SẤM SÉT — engine (thuần TypeScript, không phụ thuộc React / canvas).
 * Bước cố định DT = 1/60 s, ngẫu nhiên có hạt giống => test được, chạy giống nhau mọi máy.
 *
 * Quy ước toạ độ: x = tâm theo chiều ngang, y = BÀN CHÂN (đáy) của nhân vật; y tăng xuống dưới.
 */
import {
  LEVELS,
  type BossKind,
  type EnemyKind,
  type Level,
  type PickupKind,
} from "./levels";

export const DT = 1 / 60;
export const VIEW_H = 240;
const GRAVITY = 980;
const STEP = 12; // bậc cao tối đa tự bước lên
const PLAYER_W = 14;
const PLAYER_H = 26;
const CROUCH_H = 16;
const RUN = 92;
const JUMP_V = -330;
const MAX_FALL = 520;

export type WeaponId = "pistol" | "mg" | "shotgun" | "laser" | "rocket";
export interface WeaponDef {
  name: string;
  cd: number;
  speed: number;
  dmg: number;
  ammo: number;
  /** số viên mỗi lần bắn */
  pellets?: number;
  spread?: number;
  life?: number;
  pierce?: boolean;
  /** nổ (bán kính) */
  blast?: number;
}
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol: { name: "Súng lục", cd: 0.2, speed: 330, dmg: 1, ammo: Infinity },
  mg: {
    name: "Súng máy",
    cd: 0.075,
    speed: 360,
    dmg: 1,
    ammo: 200,
    spread: 0.06,
  },
  shotgun: {
    name: "Súng chùm",
    cd: 0.55,
    speed: 300,
    dmg: 2,
    ammo: 30,
    pellets: 5,
    spread: 0.16,
    life: 0.26,
  },
  laser: {
    name: "Laser",
    cd: 0.13,
    speed: 520,
    dmg: 1.5,
    ammo: 120,
    pierce: true,
  },
  rocket: { name: "Rocket", cd: 0.5, speed: 230, dmg: 6, ammo: 20, blast: 30 },
};
export const START_GRENADES = 10;
const GRENADE_DMG = 8;
const GRENADE_BLAST = 32;
const MELEE_RANGE = 18;
const MELEE_DMG = 3;

export interface Input {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  fire: boolean;
  grenade: boolean;
  exit: boolean;
}
export const NO_INPUT: Input = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  fire: false,
  grenade: false,
  exit: false,
};

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: 1 | -1;
  crouch: boolean;
  /** hướng ngắm đã chuẩn hoá (8 hướng) */
  aimX: number;
  aimY: number;
  hp: number;
  maxHp: number;
  lives: number;
  /** thời gian bất tử còn lại */
  inv: number;
  weapon: WeaponId;
  ammo: number;
  grenades: number;
  fireCd: number;
  grenCd: number;
  /** đang chém dao (để vẽ) */
  meleeT: number;
  /** thời điểm bắn gần nhất (lửa đầu nòng) */
  shotT: number;
  /** đi xuyên bậc khi bấm xuống + nhảy */
  dropT: number;
  /** đang lái xe tăng nào (-1 = không) */
  tank: number;
  dead: boolean;
  respawnT: number;
  walk: number;
}

export interface Tank {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
  hp: number;
  maxHp: number;
  occupied: boolean;
  facing: 1 | -1;
  aimX: number;
  aimY: number;
  gunCd: number;
  canCd: number;
  alive: boolean;
  /** vừa rời xe: chưa vào lại ngay */
  lockT: number;
  walk: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  facing: 1 | -1;
  onGround: boolean;
  /** hẹn giờ hành động */
  cd: number;
  t: number;
  /** độ cao bay (drone) */
  baseY: number;
  /** đang ra đòn (để vẽ tư thế) */
  actT: number;
  dead: boolean;
  deadT: number;
  hitT: number;
  /** quãng nghỉ trước khi bắt đầu tấn công (vừa xuất hiện) */
  warm: number;
}

export type BulletKind =
  | "bullet"
  | "pellet"
  | "laser"
  | "rocket"
  | "grenade"
  | "eBullet"
  | "eGrenade"
  | "bomb"
  | "shell"
  | "missile"
  | "wave";
export interface Bullet {
  id: number;
  from: "p" | "e";
  kind: BulletKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  dmg: number;
  life: number;
  grav: number;
  blast: number;
  pierce: boolean;
  /** kẻ địch đã trúng (đạn xuyên không trúng lại) */
  hit: number[];
  r: number;
  /** tên lửa tự dẫn */
  homing: boolean;
}

export interface Hostage {
  id: number;
  x: number;
  y: number;
  state: "tied" | "freed" | "gone";
  t: number;
  drop: PickupKind;
}
export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vy: number;
  t: number;
}

export interface Boss {
  kind: BossKind;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  vx: number;
  t: number;
  cd: number;
  /** đòn đang ra & thời gian đòn */
  move: string;
  moveT: number;
  shots: number;
  hitT: number;
  dead: boolean;
  deadT: number;
  /** đã gọi quân tiếp viện */
  called: boolean;
  /** vào trận (để vẽ hiện dần) */
  enter: number;
}

export type GEvent =
  | { type: "shot"; weapon: WeaponId | "tankGun"; x: number; y: number }
  | { type: "melee"; x: number; y: number }
  | { type: "eShot"; x: number; y: number }
  | { type: "hit"; x: number; y: number; boss?: boolean }
  | { type: "explode"; x: number; y: number; r: number }
  | { type: "die"; x: number; y: number; kind: EnemyKind; score: number }
  | { type: "jump" }
  | { type: "throw" }
  | { type: "hurt" }
  | { type: "playerDie"; x: number; y: number }
  | { type: "pickup"; kind: PickupKind; x: number; y: number }
  | { type: "rescue"; x: number; y: number }
  | { type: "tankIn" }
  | { type: "tankOut" }
  | { type: "tankDie"; x: number; y: number }
  | { type: "bossIn"; name: string }
  | { type: "bossDie"; x: number; y: number }
  | { type: "levelClear" }
  | { type: "gameOver" };

export type Status = "play" | "clear" | "over" | "won";

export interface GameState {
  level: number;
  lv: Level;
  t: number;
  camX: number;
  viewW: number;
  /** máy quay dừng (đấu trùm) */
  locked: boolean;
  player: Player;
  tanks: Tank[];
  enemies: Enemy[];
  bullets: Bullet[];
  pickups: Pickup[];
  hostages: Hostage[];
  boss: Boss | null;
  spawned: boolean[];
  score: number;
  kills: number;
  rescued: number;
  rng: number;
  nextId: number;
  status: Status;
  statusT: number;
  prev: Input;
  events: GEvent[];
  /** rung màn hình */
  shake: number;
}

// ------------------------------------------------------------ ngẫu nhiên

function rand(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const id = (s: GameState) => s.nextId++;

// ------------------------------------------------------------ địa hình

export function groundY(lv: Level, x: number): number {
  const g = lv.ground;
  if (x <= g[0][0]) return g[0][2];
  for (const [x0, x1, y] of g) if (x >= x0 && x < x1) return y;
  return g[g.length - 1][2];
}

/** Mặt đứng (đất hoặc bậc) ngay dưới chân tại x, với chân đang ở y */
function supportY(
  lv: Level,
  x: number,
  feet: number,
  prevFeet: number,
  dropping: boolean,
): number {
  let best = groundY(lv, x);
  if (!dropping)
    for (const p of lv.platforms) {
      if (x < p.x || x > p.x + p.w) continue;
      // chỉ đỡ khi trước đó chân ở trên mặt bậc (bậc một chiều)
      if (prevFeet <= p.y + 0.5 && feet >= p.y - 0.5 && p.y < best) best = p.y;
    }
  return best;
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  onGround: boolean;
}

/** Di chuyển 1 vật chịu trọng lực: tường (bậc cao), mặt đất, bậc một chiều */
function moveBody(
  s: GameState,
  b: Body,
  dt: number,
  opts: { dropping?: boolean; minX?: number; maxX?: number } = {},
) {
  const lv = s.lv;
  b.vy = Math.min(MAX_FALL, b.vy + GRAVITY * dt);
  // ngang: bị chặn nếu đất phía trước cao hơn chân quá STEP
  if (b.vx !== 0) {
    let nx = b.x + b.vx * dt;
    const ahead = groundY(lv, nx + Math.sign(b.vx) * 6);
    if (ahead < b.y - STEP) nx = b.x;
    if (opts.minX !== undefined) nx = Math.max(opts.minX, nx);
    if (opts.maxX !== undefined) nx = Math.min(opts.maxX, nx);
    b.x = nx;
  }
  const prev = b.y;
  let ny = b.y + b.vy * dt;
  const sup = supportY(lv, b.x, ny, prev, !!opts.dropping);
  b.onGround = false;
  if (b.vy >= 0 && ny >= sup) {
    ny = sup;
    b.vy = 0;
    b.onGround = true;
  } else if (b.vy >= 0 && ny < sup && sup - ny <= 3 && Math.abs(b.vy) < 1) {
    ny = sup;
    b.onGround = true;
  }
  // bước xuống dốc nhẹ: bám đất
  if (!b.onGround && b.vy >= 0) {
    const g = supportY(lv, b.x, ny + STEP, prev, !!opts.dropping);
    if (g - ny <= 4 && g >= ny) {
      ny = g;
      b.vy = 0;
      b.onGround = true;
    }
  }
  b.y = ny;
}

// ------------------------------------------------------------ tạo ván

const ENEMY_DEF: Record<
  EnemyKind,
  { w: number; h: number; hp: number; score: number; speed: number }
> = {
  soldier: { w: 14, h: 26, hp: 2, score: 100, speed: 46 },
  grenadier: { w: 14, h: 26, hp: 3, score: 150, speed: 38 },
  knifer: { w: 14, h: 24, hp: 2, score: 120, speed: 98 },
  drone: { w: 22, h: 12, hp: 4, score: 200, speed: 60 },
  turret: { w: 22, h: 18, hp: 12, score: 300, speed: 0 },
  tank: { w: 48, h: 30, hp: 30, score: 800, speed: 26 },
};
export const enemyScore = (k: EnemyKind) => ENEMY_DEF[k].score;

function newPlayer(lives = 3, keep?: Partial<Player>): Player {
  return {
    x: 60,
    y: 150,
    vx: 0,
    vy: 0,
    onGround: false,
    facing: 1,
    crouch: false,
    aimX: 1,
    aimY: 0,
    hp: 3,
    maxHp: 3,
    lives,
    inv: 1.5,
    weapon: "pistol",
    ammo: Infinity,
    grenades: START_GRENADES,
    fireCd: 0,
    grenCd: 0,
    meleeT: 0,
    shotT: -9,
    dropT: 0,
    tank: -1,
    dead: false,
    respawnT: 0,
    walk: 0,
    ...keep,
  };
}

export function newGame(
  level = 0,
  viewW = 430,
  seed = 1,
  carry?: { score: number; lives: number },
): GameState {
  const lv = LEVELS[level];
  const s: GameState = {
    level,
    lv,
    t: 0,
    camX: 0,
    viewW,
    locked: false,
    player: newPlayer(carry?.lives ?? 3),
    tanks: [],
    enemies: [],
    bullets: [],
    pickups: [],
    hostages: [],
    boss: null,
    spawned: lv.spawns.map(() => false),
    score: carry?.score ?? 0,
    kills: 0,
    rescued: 0,
    rng: seed | 0 || 1,
    nextId: 1,
    status: "play",
    statusT: 0,
    prev: { ...NO_INPUT },
    events: [],
    shake: 0,
  };
  s.player.y = groundY(lv, s.player.x);
  for (const tx of lv.tanks)
    s.tanks.push({
      id: id(s),
      x: tx,
      y: groundY(lv, tx),
      vx: 0,
      vy: 0,
      onGround: true,
      hp: 14,
      maxHp: 14,
      occupied: false,
      facing: 1,
      aimX: 1,
      aimY: 0,
      gunCd: 0,
      canCd: 0,
      alive: true,
      lockT: 0,
      walk: 0,
    });
  for (const h of lv.hostages)
    s.hostages.push({
      id: id(s),
      x: h.x,
      y: h.y ?? groundY(lv, h.x),
      state: "tied",
      t: 0,
      drop: h.drop,
    });
  for (const p of lv.pickups)
    s.pickups.push({
      id: id(s),
      kind: p.kind,
      x: p.x,
      y: p.y ?? groundY(lv, p.x),
      vy: 0,
      t: 0,
    });
  return s;
}

function spawnEnemy(
  s: GameState,
  kind: EnemyKind,
  x: number,
  fromLeft = false,
) {
  const d = ENEMY_DEF[kind];
  const y = kind === "drone" ? 70 + rand(s) * 30 : groundY(s.lv, x);
  s.enemies.push({
    id: id(s),
    kind,
    x,
    y,
    vx: 0,
    vy: 0,
    w: d.w,
    h: d.h,
    hp: d.hp,
    maxHp: d.hp,
    facing: fromLeft ? 1 : -1,
    onGround: kind !== "drone",
    cd: 0.8 + rand(s) * 1.2,
    t: rand(s) * 3,
    baseY: y,
    actT: 0,
    dead: false,
    deadT: 0,
    hitT: 0,
    warm: 0.6,
  });
}

function newBoss(s: GameState): Boss {
  const lv = s.lv;
  const right = lv.length - 50;
  const base = {
    t: 0,
    cd: 2,
    move: "idle",
    moveT: 0,
    shots: 0,
    hitT: 0,
    dead: false,
    deadT: 0,
    called: false,
    enter: 0,
    vx: 0,
  };
  switch (lv.boss) {
    case "crab":
      return {
        ...base,
        kind: "crab",
        name: lv.bossName,
        x: right,
        y: groundY(lv, right),
        w: 92,
        h: 64,
        hp: 260,
        maxHp: 260,
      };
    case "gunship":
      return {
        ...base,
        kind: "gunship",
        name: lv.bossName,
        x: right,
        y: 70,
        w: 104,
        h: 44,
        hp: 340,
        maxHp: 340,
      };
    default:
      return {
        ...base,
        kind: "walker",
        name: lv.bossName,
        x: right - 10,
        y: groundY(lv, right),
        w: 110,
        h: 96,
        hp: 460,
        maxHp: 460,
      };
  }
}

// ------------------------------------------------------------ hỗ trợ va chạm

/** Hộp va chạm (trái, trên, phải, dưới) */
type Box = [number, number, number, number];
const boxOfEnemy = (e: Enemy): Box =>
  e.kind === "drone"
    ? [e.x - e.w / 2, e.y - e.h / 2, e.x + e.w / 2, e.y + e.h / 2]
    : [e.x - e.w / 2, e.y - e.h, e.x + e.w / 2, e.y];
const boxOfBoss = (b: Boss): Box =>
  b.kind === "gunship"
    ? [b.x - b.w / 2, b.y - b.h / 2, b.x + b.w / 2, b.y + b.h / 2]
    : [b.x - b.w / 2, b.y - b.h, b.x + b.w / 2, b.y];
function boxOfPlayer(s: GameState): Box {
  const p = s.player;
  if (p.tank >= 0) {
    const t = s.tanks.find((k) => k.id === p.tank)!;
    return [t.x - 22, t.y - 30, t.x + 22, t.y];
  }
  const h = p.crouch ? CROUCH_H : PLAYER_H;
  return [p.x - PLAYER_W / 2, p.y - h, p.x + PLAYER_W / 2, p.y];
}
const inBox = (x: number, y: number, b: Box, pad = 0) =>
  x >= b[0] - pad && x <= b[2] + pad && y >= b[1] - pad && y <= b[3] + pad;
const overlap = (a: Box, b: Box) =>
  a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

function bullet(
  s: GameState,
  b: Partial<Bullet> &
    Pick<Bullet, "from" | "kind" | "x" | "y" | "vx" | "vy" | "dmg">,
) {
  s.bullets.push({
    id: id(s),
    life: 2.2,
    grav: 0,
    blast: 0,
    pierce: false,
    hit: [],
    r: 2,
    homing: false,
    ...b,
  });
}

// ------------------------------------------------------------ người chơi

/** Hướng ngắm 8 hướng từ phím đang giữ */
function aimFrom(inp: Input, p: Player, inTank: boolean): [number, number] {
  let ax = 0;
  let ay = 0;
  if (inp.up) ay = -1;
  // ngắm xuống: chỉ khi đang trên không (đứng đất thì xuống = ngồi), xe tăng thì được
  if (inp.down && (!p.onGround || inTank)) ay = 1;
  if (inp.left) ax = -1;
  if (inp.right) ax = 1;
  if (ax === 0 && ay === 0) ax = p.facing;
  if (ay !== 0 && ax === 0) return [0, ay];
  const n = Math.hypot(ax, ay);
  return [ax / n, ay / n];
}

function hurtPlayer(s: GameState, dmg = 1) {
  const p = s.player;
  if (p.dead || p.inv > 0 || s.status !== "play") return;
  if (p.tank >= 0) {
    const t = s.tanks.find((k) => k.id === p.tank);
    if (t) {
      t.hp -= dmg;
      s.events.push({ type: "hit", x: t.x, y: t.y - 16 });
      p.inv = 0.25;
      if (t.hp <= 0) destroyTank(s, t);
      return;
    }
  }
  p.hp -= dmg;
  p.inv = 1.3;
  s.events.push({ type: "hurt" });
  s.shake = Math.max(s.shake, 3);
  if (p.hp <= 0) {
    p.dead = true;
    p.respawnT = 1.6;
    p.vy = -220;
    p.vx = -p.facing * 40;
    s.events.push({ type: "playerDie", x: p.x, y: p.y });
  }
}

function destroyTank(s: GameState, t: Tank) {
  t.alive = false;
  t.occupied = false;
  explode(s, t.x, t.y - 14, 40, 10, "p");
  s.events.push({ type: "tankDie", x: t.x, y: t.y });
  const p = s.player;
  if (p.tank === t.id) {
    p.tank = -1;
    p.x = t.x;
    p.y = t.y - 30;
    p.vy = -260;
    p.inv = 1.5;
  }
}

function explode(
  s: GameState,
  x: number,
  y: number,
  r: number,
  dmg: number,
  from: "p" | "e",
) {
  s.events.push({ type: "explode", x, y, r });
  s.shake = Math.max(s.shake, r > 30 ? 5 : 3);
  if (from === "p") {
    for (const e of s.enemies) {
      if (e.dead) continue;
      const b = boxOfEnemy(e);
      const cx = Math.max(b[0], Math.min(x, b[2]));
      const cy = Math.max(b[1], Math.min(y, b[3]));
      if (Math.hypot(cx - x, cy - y) <= r) damageEnemy(s, e, dmg);
    }
    if (s.boss && !s.boss.dead) {
      const b = boxOfBoss(s.boss);
      const cx = Math.max(b[0], Math.min(x, b[2]));
      const cy = Math.max(b[1], Math.min(y, b[3]));
      if (Math.hypot(cx - x, cy - y) <= r) damageBoss(s, dmg);
    }
    for (const h of s.hostages)
      if (
        h.state === "tied" &&
        Math.abs(h.x - x) < r &&
        Math.abs(h.y - 8 - y) < r
      )
        freeHostage(s, h);
  } else {
    const b = boxOfPlayer(s);
    const cx = Math.max(b[0], Math.min(x, b[2]));
    const cy = Math.max(b[1], Math.min(y, b[3]));
    if (Math.hypot(cx - x, cy - y) <= r) hurtPlayer(s, 1);
  }
}

function damageEnemy(s: GameState, e: Enemy, dmg: number) {
  if (e.dead) return;
  e.hp -= dmg;
  e.hitT = 0.1;
  s.events.push({
    type: "hit",
    x: e.x,
    y: e.kind === "drone" ? e.y : e.y - e.h / 2,
  });
  if (e.hp <= 0) {
    e.dead = true;
    e.deadT = 0;
    e.vy = e.kind === "drone" ? 40 : -120;
    e.vx = -e.facing * 30;
    const sc = ENEMY_DEF[e.kind].score;
    s.score += sc;
    s.kills++;
    s.events.push({ type: "die", x: e.x, y: e.y, kind: e.kind, score: sc });
    if (e.kind === "tank" || e.kind === "turret" || e.kind === "drone")
      explode(
        s,
        e.x,
        e.kind === "drone" ? e.y : e.y - e.h / 2,
        e.kind === "tank" ? 36 : 22,
        4,
        "p",
      );
    // thỉnh thoảng rơi đồ
    const r = rand(s);
    if (e.kind === "tank")
      dropPickup(s, e.x, e.y - 20, rand(s) < 0.5 ? "grenades" : "rocket");
    else if (r < 0.08) dropPickup(s, e.x, e.y - 10, "coin");
  }
}

function damageBoss(s: GameState, dmg: number) {
  const b = s.boss;
  if (!b || b.dead || b.enter < 1) return;
  b.hp -= dmg;
  b.hitT = 0.08;
  s.events.push({ type: "hit", x: b.x, y: b.y - b.h / 2, boss: true });
  if (b.hp <= 0) {
    b.dead = true;
    b.deadT = 0;
    s.score += 5000;
    s.events.push({ type: "bossDie", x: b.x, y: b.y });
    s.shake = 8;
  }
}

function dropPickup(s: GameState, x: number, y: number, kind: PickupKind) {
  s.pickups.push({ id: id(s), kind, x, y, vy: -140, t: 0 });
}

function freeHostage(s: GameState, h: Hostage) {
  if (h.state !== "tied") return;
  h.state = "freed";
  h.t = 0;
  s.rescued++;
  s.score += 500;
  s.events.push({ type: "rescue", x: h.x, y: h.y });
  dropPickup(s, h.x + 6, h.y - 16, h.drop);
}

function applyPickup(s: GameState, k: Pickup) {
  const p = s.player;
  switch (k.kind) {
    case "grenades":
      p.grenades = Math.min(30, p.grenades + 10);
      break;
    case "heart":
      p.hp = Math.min(p.maxHp, p.hp + 1);
      break;
    case "coin":
      s.score += 300;
      break;
    default: {
      const w = k.kind as WeaponId;
      // nhặt lại cùng súng: cộng đạn
      if (p.weapon === w) p.ammo += WEAPONS[w].ammo;
      else {
        p.weapon = w;
        p.ammo = WEAPONS[w].ammo;
      }
    }
  }
  s.score += 50;
  s.events.push({ type: "pickup", kind: k.kind, x: k.x, y: k.y });
}

function fireWeapon(
  s: GameState,
  ox: number,
  oy: number,
  ax: number,
  ay: number,
) {
  const p = s.player;
  const w = WEAPONS[p.weapon];
  const pellets = w.pellets ?? 1;
  for (let i = 0; i < pellets; i++) {
    const spread =
      pellets > 1
        ? (i - (pellets - 1) / 2) * (w.spread ?? 0)
        : (rand(s) - 0.5) * 2 * (w.spread ?? 0);
    const ang = Math.atan2(ay, ax) + spread;
    bullet(s, {
      from: "p",
      kind:
        p.weapon === "laser"
          ? "laser"
          : p.weapon === "rocket"
            ? "rocket"
            : p.weapon === "shotgun"
              ? "pellet"
              : "bullet",
      x: ox,
      y: oy,
      vx: Math.cos(ang) * w.speed,
      vy: Math.sin(ang) * w.speed,
      dmg: w.dmg,
      life: w.life ?? 1.6,
      pierce: !!w.pierce,
      blast: w.blast ?? 0,
      homing: p.weapon === "rocket",
      r: p.weapon === "rocket" ? 3 : 2,
    });
  }
  if (p.weapon !== "pistol") {
    p.ammo -= 1;
    if (p.ammo <= 0) {
      p.weapon = "pistol";
      p.ammo = Infinity;
    }
  }
  p.fireCd = w.cd;
  p.shotT = s.t;
  s.events.push({ type: "shot", weapon: p.weapon, x: ox, y: oy });
}

/** Kẻ địch / trùm ở sát trước mặt (để chém dao thay vì bắn) */
function meleeTarget(s: GameState): Enemy | "boss" | null {
  const p = s.player;
  const reach: Box = [
    p.facing > 0 ? p.x : p.x - MELEE_RANGE - 4,
    p.y - PLAYER_H,
    p.facing > 0 ? p.x + MELEE_RANGE + 4 : p.x,
    p.y,
  ];
  for (const e of s.enemies)
    if (
      !e.dead &&
      e.kind !== "drone" &&
      e.kind !== "tank" &&
      overlap(reach, boxOfEnemy(e))
    )
      return e;
  return null;
}

function updatePlayer(s: GameState, inp: Input) {
  const p = s.player;
  const dt = DT;
  const pressed = (k: keyof Input) => inp[k] && !s.prev[k];
  p.inv = Math.max(0, p.inv - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.grenCd = Math.max(0, p.grenCd - dt);
  p.meleeT = Math.max(0, p.meleeT - dt);
  p.dropT = Math.max(0, p.dropT - dt);
  const minX = s.camX + 6;
  const maxX = s.camX + s.viewW - 6;

  if (p.dead) {
    moveBody(s, p, dt, { minX, maxX });
    p.vx *= 0.96;
    p.respawnT -= dt;
    if (p.respawnT <= 0) {
      p.lives -= 1;
      if (p.lives <= 0) {
        s.status = "over";
        s.statusT = 0;
        s.events.push({ type: "gameOver" });
        return;
      }
      const keepScore = {
        lives: p.lives,
        grenades: Math.max(p.grenades, START_GRENADES),
      };
      s.player = newPlayer(p.lives, keepScore);
      s.player.x = s.camX + 50;
      s.player.y = 40;
      s.player.inv = 2.2;
    }
    return;
  }

  // ---------- đang lái xe tăng
  if (p.tank >= 0) {
    const t = s.tanks.find((k) => k.id === p.tank)!;
    t.lockT = Math.max(0, t.lockT - dt);
    t.gunCd = Math.max(0, t.gunCd - dt);
    t.canCd = Math.max(0, t.canCd - dt);
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
    t.vx = dir * 72;
    if (dir) t.facing = dir as 1 | -1;
    if (pressed("jump") && t.onGround) t.vy = -240;
    moveBody(s, t, dt, { minX: minX + 16, maxX: maxX - 16 });
    if (t.onGround && dir) t.walk += Math.abs(t.vx) * dt;
    [t.aimX, t.aimY] = aimFrom(
      inp,
      { ...p, facing: t.facing, onGround: t.onGround },
      true,
    );
    p.x = t.x;
    p.y = t.y;
    p.facing = t.facing;
    // súng máy trên tháp: theo hướng ngắm, bắn liên tục
    if (inp.fire && t.gunCd <= 0) {
      const ox = t.x + t.aimX * 16;
      const oy = t.y - 26 + t.aimY * 12;
      const ang = Math.atan2(t.aimY, t.aimX) + (rand(s) - 0.5) * 0.08;
      bullet(s, {
        from: "p",
        kind: "bullet",
        x: ox,
        y: oy,
        vx: Math.cos(ang) * 380,
        vy: Math.sin(ang) * 380,
        dmg: 1,
      });
      t.gunCd = 0.08;
      s.events.push({ type: "shot", weapon: "tankGun", x: ox, y: oy });
    }
    // pháo chính (nút lựu đạn): đạn pháo nổ, bắn thẳng trước mặt
    if (pressed("grenade") && t.canCd <= 0) {
      bullet(s, {
        from: "p",
        kind: "shell",
        x: t.x + t.facing * 26,
        y: t.y - 14,
        vx: t.facing * 320,
        vy: -40,
        grav: 260,
        dmg: 10,
        blast: 34,
        r: 3,
      });
      t.canCd = 0.7;
      s.events.push({
        type: "shot",
        weapon: "rocket",
        x: t.x + t.facing * 26,
        y: t.y - 14,
      });
    }
    if (pressed("exit")) {
      t.occupied = false;
      t.lockT = 1;
      p.tank = -1;
      p.y = t.y - 32;
      p.vy = -260;
      p.inv = 0.6;
      s.events.push({ type: "tankOut" });
    }
    return;
  }

  // ---------- đi bộ
  const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
  p.crouch = inp.down && p.onGround;
  const speed = p.crouch ? RUN * 0.45 : RUN;
  p.vx = dir * speed;
  if (dir) p.facing = dir as 1 | -1;
  if (pressed("jump")) {
    if (
      p.onGround &&
      inp.down &&
      s.lv.platforms.some(
        (q) => Math.abs(q.y - p.y) < 1 && p.x >= q.x && p.x <= q.x + q.w,
      )
    ) {
      p.dropT = 0.25; // đi xuyên xuống khỏi bậc
    } else if (p.onGround) {
      p.vy = JUMP_V;
      p.onGround = false;
      s.events.push({ type: "jump" });
    }
  }
  // thả nút nhảy sớm -> nhảy thấp
  if (!inp.jump && p.vy < -140) p.vy = -140;
  moveBody(s, p, dt, { dropping: p.dropT > 0, minX, maxX });
  if (p.onGround && dir) p.walk += Math.abs(p.vx) * dt;
  [p.aimX, p.aimY] = aimFrom(inp, p, false);

  // ---------- bắn / chém
  if (inp.fire && p.fireCd <= 0) {
    const tgt = p.aimY === 0 ? meleeTarget(s) : null;
    if (tgt && tgt !== "boss" && pressed("fire")) {
      damageEnemy(s, tgt, MELEE_DMG);
      p.meleeT = 0.25;
      p.fireCd = 0.3;
      s.events.push({ type: "melee", x: tgt.x, y: tgt.y - 12 });
    } else {
      // giữ nút bắn: mọi súng tự bắn theo nhịp riêng (súng lục chậm hơn súng máy)
      const h = p.crouch ? 10 : 17;
      const ox = p.x + p.aimX * 12;
      const oy = p.y - h + p.aimY * 12;
      fireWeapon(s, ox, oy, p.aimX, p.aimY);
    }
  }
  // ---------- lựu đạn
  if (pressed("grenade") && p.grenCd <= 0 && p.grenades > 0) {
    p.grenades -= 1;
    p.grenCd = 0.35;
    bullet(s, {
      from: "p",
      kind: "grenade",
      x: p.x + p.facing * 6,
      y: p.y - 20,
      vx: p.facing * 150 + p.vx * 0.4,
      vy: -230,
      grav: 700,
      dmg: GRENADE_DMG,
      blast: GRENADE_BLAST,
      life: 3,
      r: 3,
    });
    s.events.push({ type: "throw" });
  }

  // ---------- vào xe tăng: chạm vào khi đang rơi / ngồi xuống cạnh xe
  for (const t of s.tanks) {
    if (!t.alive || t.occupied || t.lockT > 0) {
      t.lockT = Math.max(0, t.lockT - dt);
      continue;
    }
    const near = Math.abs(t.x - p.x) < 20 && Math.abs(t.y - p.y) < 30;
    if (near && ((p.vy > 0 && p.y < t.y - 10) || (inp.down && p.onGround))) {
      t.occupied = true;
      t.facing = p.facing;
      p.tank = t.id;
      p.crouch = false;
      s.events.push({ type: "tankIn" });
      break;
    }
  }

  // ---------- nhặt đồ / cứu con tin bằng cách chạm
  const pb = boxOfPlayer(s);
  for (const k of s.pickups)
    if (k.t > 0.25 && inBox(k.x, k.y - 5, pb, 4)) {
      applyPickup(s, k);
      k.t = -1;
    }
  s.pickups = s.pickups.filter((k) => k.t >= 0);
  for (const h of s.hostages)
    if (h.state === "tied" && inBox(h.x, h.y - 8, pb, 2)) freeHostage(s, h);
}

// ------------------------------------------------------------ kẻ địch

function updateEnemies(s: GameState) {
  const p = s.player;
  const dt = DT;
  const pb = boxOfPlayer(s);
  const px = p.x;
  const py = p.y - (p.tank >= 0 ? 16 : p.crouch ? 8 : 14);
  for (const e of s.enemies) {
    e.hitT = Math.max(0, e.hitT - dt);
    e.actT = Math.max(0, e.actT - dt);
    if (e.dead) {
      e.deadT += dt;
      if (e.kind === "drone") {
        e.vy += 300 * dt;
        e.y += e.vy * dt;
        e.x += e.vx * dt;
      } else if (e.kind !== "turret" && e.kind !== "tank") {
        moveBody(s, e, dt);
        e.vx *= 0.95;
      }
      continue;
    }
    e.t += dt;
    e.warm = Math.max(0, e.warm - dt);
    const dx = px - e.x;
    const dist = Math.abs(dx);
    if (e.kind !== "drone") e.facing = dx >= 0 ? 1 : -1;
    const d = ENEMY_DEF[e.kind];
    const ready = e.warm <= 0 && !p.dead;
    e.cd -= dt;

    switch (e.kind) {
      case "soldier": {
        const want = 110 + (e.id % 4) * 15;
        e.vx =
          dist > want
            ? Math.sign(dx) * d.speed
            : dist < 60
              ? -Math.sign(dx) * d.speed * 0.6
              : 0;
        if (ready && e.cd <= 0 && dist < 260) {
          const ang = Math.atan2(py - (e.y - 17), dx);
          bullet(s, {
            from: "e",
            kind: "eBullet",
            x: e.x + e.facing * 10,
            y: e.y - 17,
            vx: Math.cos(ang) * 150,
            vy: Math.sin(ang) * 150,
            dmg: 1,
            life: 2.4,
          });
          e.cd = 1.6 + rand(s) * 1.2;
          e.actT = 0.25;
          s.events.push({ type: "eShot", x: e.x, y: e.y - 17 });
        }
        moveBody(s, e, dt);
        break;
      }
      case "grenadier": {
        e.vx =
          dist > 150
            ? Math.sign(dx) * d.speed
            : dist < 90
              ? -Math.sign(dx) * d.speed
              : 0;
        if (ready && e.cd <= 0 && dist < 240) {
          // ném vòng cung: tốc độ ngang theo khoảng cách, thời gian bay ~0.9 s
          const tFly = 0.9;
          bullet(s, {
            from: "e",
            kind: "eGrenade",
            x: e.x,
            y: e.y - 22,
            vx: dx / tFly,
            vy: -0.5 * 600 * tFly + (py - (e.y - 22)) / tFly,
            grav: 600,
            dmg: 1,
            blast: 22,
            life: 3,
            r: 3,
          });
          e.cd = 2.4 + rand(s);
          e.actT = 0.35;
        }
        moveBody(s, e, dt);
        break;
      }
      case "knifer": {
        e.vx = Math.sign(dx) * d.speed;
        if (ready && overlap(pb, boxOfEnemy(e)) && e.cd <= 0) {
          hurtPlayer(s, 1);
          e.cd = 0.9;
          e.actT = 0.3;
        }
        moveBody(s, e, dt);
        break;
      }
      case "drone": {
        // lượn trên đầu người chơi, thả bom
        const target = px + Math.sin(e.t * 1.3) * 40;
        e.vx = Math.max(-d.speed, Math.min(d.speed, (target - e.x) * 1.5));
        e.x += e.vx * dt;
        e.y = e.baseY + Math.sin(e.t * 3) * 6;
        e.facing = e.vx >= 0 ? 1 : -1;
        if (ready && e.cd <= 0 && Math.abs(target - e.x) < 50) {
          bullet(s, {
            from: "e",
            kind: "bomb",
            x: e.x,
            y: e.y + 6,
            vx: e.vx * 0.3,
            vy: 20,
            grav: 420,
            dmg: 1,
            blast: 20,
            life: 3,
            r: 3,
          });
          e.cd = 1.8 + rand(s);
        }
        break;
      }
      case "turret": {
        if (ready && e.cd <= 0 && dist < 300) {
          const ox = e.x;
          const oy = e.y - 14;
          const ang = Math.atan2(py - oy, dx);
          for (const k of [-0.12, 0, 0.12])
            bullet(s, {
              from: "e",
              kind: "eBullet",
              x: ox + Math.cos(ang) * 12,
              y: oy + Math.sin(ang) * 12,
              vx: Math.cos(ang + k) * 160,
              vy: Math.sin(ang + k) * 160,
              dmg: 1,
              life: 2.6,
            });
          e.cd = 2 + rand(s) * 0.8;
          e.actT = 0.3;
          s.events.push({ type: "eShot", x: ox, y: oy });
        }
        break;
      }
      case "tank": {
        e.vx =
          dist > 140
            ? Math.sign(dx) * d.speed
            : dist < 80
              ? -Math.sign(dx) * d.speed
              : 0;
        if (ready && e.cd <= 0 && dist < 280) {
          bullet(s, {
            from: "e",
            kind: "shell",
            x: e.x + e.facing * 26,
            y: e.y - 20,
            vx: e.facing * 170,
            vy: -60,
            grav: 200,
            dmg: 1,
            blast: 24,
            life: 3,
            r: 3,
          });
          e.cd = 2.8 + rand(s);
          e.actT = 0.3;
          s.events.push({ type: "eShot", x: e.x, y: e.y - 20 });
        }
        moveBody(s, e, dt);
        if (overlap(pb, boxOfEnemy(e))) hurtPlayer(s, 1);
        break;
      }
    }
  }
  // dọn xác đã lâu / ra khỏi màn
  s.enemies = s.enemies.filter(
    (e) =>
      !(e.dead && e.deadT > 1.4) &&
      e.x > s.camX - 140 &&
      e.x < s.camX + s.viewW + 260,
  );
}

// ------------------------------------------------------------ trùm

function updateBoss(s: GameState) {
  const b = s.boss;
  if (!b) return;
  const dt = DT;
  const p = s.player;
  b.hitT = Math.max(0, b.hitT - dt);
  b.enter = Math.min(1, b.enter + dt / 1.5);
  if (b.dead) {
    b.deadT += dt;
    if (
      b.deadT < 2.2 &&
      Math.floor(b.deadT * 8) !== Math.floor((b.deadT - dt) * 8)
    )
      s.events.push({
        type: "explode",
        x: b.x + (rand(s) - 0.5) * b.w,
        y: b.y - rand(s) * b.h * (b.kind === "gunship" ? 0 : 1),
        r: 22,
      });
    if (b.deadT > 2.6 && s.status === "play") {
      s.status = LEVELS[s.level + 1] ? "clear" : "won";
      s.statusT = 0;
      s.events.push({ type: "levelClear" });
    }
    return;
  }
  if (b.enter < 1) return;
  b.t += dt;
  b.cd -= dt;
  b.moveT = Math.max(0, b.moveT - dt);
  const angry = b.hp < b.maxHp / 2;
  const arenaL = s.camX + 40;
  const arenaR = s.camX + s.viewW - 30;
  const px = p.x;
  const py = p.y - 14;
  const pb = boxOfPlayer(s);

  if (b.kind === "crab") {
    // đi ngang qua lại; đòn: bắn toả, kẹp lao tới tạo sóng đất
    if (b.move === "charge") {
      b.x += b.vx * dt;
      if (b.x < arenaL + b.w / 2 || b.x > arenaR - b.w / 2) {
        b.x = Math.max(arenaL + b.w / 2, Math.min(arenaR - b.w / 2, b.x));
        b.move = "idle";
        s.shake = 6;
        // sóng đất 2 phía
        for (const dir of [-1, 1])
          bullet(s, {
            from: "e",
            kind: "wave",
            x: b.x + dir * b.w * 0.4,
            y: groundY(s.lv, b.x) - 6,
            vx: dir * 150,
            vy: 0,
            dmg: 1,
            life: 2.2,
            r: 7,
          });
        b.cd = angry ? 1 : 1.6;
      }
    } else {
      const target = px > b.x ? arenaR - b.w / 2 - 10 : b.x;
      b.x +=
        Math.sign(target - b.x) * Math.min(Math.abs(target - b.x), 30 * dt);
      if (b.cd <= 0) {
        if (rand(s) < 0.45) {
          b.move = "charge";
          b.vx = (px < b.x ? -1 : 1) * (angry ? 190 : 150);
        } else {
          const n = angry ? 7 : 5;
          const ox = b.x - b.w * 0.25;
          const oy = b.y - b.h * 0.75;
          for (let i = 0; i < n; i++) {
            const ang = Math.PI + (i - (n - 1) / 2) * 0.16 - 0.15;
            bullet(s, {
              from: "e",
              kind: "eBullet",
              x: ox,
              y: oy,
              vx: Math.cos(ang) * 140,
              vy: Math.sin(ang) * 140,
              dmg: 1,
              life: 3,
            });
          }
          s.events.push({ type: "eShot", x: ox, y: oy });
          b.cd = angry ? 1.3 : 1.9;
        }
        b.moveT = 0.4;
      }
    }
    b.y = groundY(s.lv, b.x);
    if (angry && !b.called) {
      b.called = true;
      spawnEnemy(s, "soldier", s.camX + s.viewW + 10);
      spawnEnemy(s, "soldier", s.camX - 10, true);
    }
  } else if (b.kind === "gunship") {
    // bay qua lại phía trên; đòn: loạt đạn ngắm, rải bom, tên lửa dẫn đường (khi nổi giận)
    const span = (arenaR - arenaL) / 2 - b.w / 2;
    const mid = (arenaL + arenaR) / 2;
    b.x = mid + Math.sin(b.t * (angry ? 0.75 : 0.55)) * span;
    b.y = 62 + Math.sin(b.t * 1.7) * 8;
    if (b.move === "burst" && b.moveT > 0) {
      if (Math.floor(b.moveT * 12) !== Math.floor((b.moveT + dt) * 12)) {
        const ox = b.x - 18;
        const oy = b.y + 14;
        const ang = Math.atan2(py - oy, px - ox);
        bullet(s, {
          from: "e",
          kind: "eBullet",
          x: ox,
          y: oy,
          vx: Math.cos(ang) * 175,
          vy: Math.sin(ang) * 175,
          dmg: 1,
          life: 2.5,
        });
        s.events.push({ type: "eShot", x: ox, y: oy });
      }
    } else if (b.move === "bombs" && b.moveT > 0) {
      if (Math.floor(b.moveT * 5) !== Math.floor((b.moveT + dt) * 5))
        bullet(s, {
          from: "e",
          kind: "bomb",
          x: b.x,
          y: b.y + 18,
          vx: 0,
          vy: 30,
          grav: 420,
          dmg: 1,
          blast: 24,
          life: 3,
          r: 3,
        });
    } else if (b.cd <= 0) {
      const r = rand(s);
      if (angry && r < 0.3) {
        for (const dir of [-1, 1])
          bullet(s, {
            from: "e",
            kind: "missile",
            x: b.x + dir * 30,
            y: b.y + 10,
            vx: dir * 60,
            vy: 40,
            dmg: 1,
            blast: 22,
            life: 4,
            homing: true,
            r: 3,
          });
        b.cd = 2.2;
      } else if (r < 0.65) {
        b.move = "burst";
        b.moveT = 1;
        b.cd = angry ? 1.8 : 2.4;
      } else {
        b.move = "bombs";
        b.moveT = 1;
        b.cd = angry ? 1.8 : 2.4;
      }
    }
  } else {
    // cỗ máy đi bộ: pháo vòng cung 3 phát, tia quét thấp (phải nhảy), gọi máy bay nhỏ
    const target = px > b.x - 60 ? arenaR - b.w / 2 : arenaR - b.w / 2 - 70;
    b.x += Math.sign(target - b.x) * Math.min(Math.abs(target - b.x), 18 * dt);
    b.y = groundY(s.lv, b.x);
    if (b.move === "sweep" && b.moveT > 0) {
      // tia sát đất: trúng nếu người chơi đang đứng đất trong tầm
      if (b.moveT < 0.9 && p.onGround && px < b.x && p.tank < 0)
        hurtPlayer(s, 1);
      if (b.moveT < 0.9 && p.tank >= 0 && px < b.x) hurtPlayer(s, 1);
    } else if (b.cd <= 0) {
      const r = rand(s);
      if (r < 0.35) {
        b.move = "sweep";
        b.moveT = 1.5; // 0.6 s báo trước, 0.9 s bắn
        b.cd = angry ? 1.6 : 2.4;
      } else if (r < 0.8 || !angry) {
        const n = angry ? 4 : 3;
        for (let i = 0; i < n; i++) {
          const tFly = 1 + i * 0.18;
          const tx = px + (i - 1) * 34;
          const oy = b.y - b.h + 10;
          bullet(s, {
            from: "e",
            kind: "shell",
            x: b.x - 30,
            y: oy,
            vx: (tx - (b.x - 30)) / tFly,
            vy: -0.5 * 420 * tFly + (groundY(s.lv, tx) - oy) / tFly,
            grav: 420,
            dmg: 1,
            blast: 26,
            life: 4,
            r: 4,
          });
        }
        s.events.push({ type: "eShot", x: b.x - 30, y: b.y - b.h });
        b.cd = angry ? 1.6 : 2.2;
        b.move = "cannon";
        b.moveT = 0.4;
      } else {
        spawnEnemy(s, "drone", s.camX + s.viewW + 10);
        spawnEnemy(s, "drone", s.camX - 10, true);
        b.cd = 2;
      }
    }
  }
  // chạm thân trùm
  if (b.kind !== "gunship" && overlap(pb, boxOfBoss(b))) hurtPlayer(s, 1);
}

// ------------------------------------------------------------ đạn

function updateBullets(s: GameState) {
  const dt = DT;
  const p = s.player;
  const pb = boxOfPlayer(s);
  for (const b of s.bullets) {
    b.life -= dt;
    if (b.homing) {
      // tên lửa: quay dần về mục tiêu gần nhất
      let tx: number | null = null;
      let ty = 0;
      if (b.from === "p") {
        let best = 1e9;
        for (const e of s.enemies)
          if (!e.dead) {
            const d = Math.hypot(e.x - b.x, e.y - b.y);
            if (d < best && d < 220) {
              best = d;
              tx = e.x;
              ty = e.kind === "drone" ? e.y : e.y - e.h / 2;
            }
          }
        if (s.boss && !s.boss.dead) {
          const d = Math.hypot(s.boss.x - b.x, s.boss.y - b.y);
          if (d < best) {
            tx = s.boss.x;
            ty = s.boss.y - (s.boss.kind === "gunship" ? 0 : s.boss.h / 2);
          }
        }
      } else {
        tx = p.x;
        ty = p.y - 12;
      }
      if (tx !== null) {
        const sp = Math.hypot(b.vx, b.vy) || 1;
        const want = Math.atan2(ty - b.y, tx - b.x);
        const cur = Math.atan2(b.vy, b.vx);
        let da = want - cur;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        const turn = (b.from === "p" ? 3 : 2) * dt;
        const na = cur + Math.max(-turn, Math.min(turn, da));
        const nsp = Math.min(b.from === "p" ? 300 : 170, sp + 120 * dt);
        b.vx = Math.cos(na) * nsp;
        b.vy = Math.sin(na) * nsp;
      }
    }
    b.vy += b.grav * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.kind === "wave") b.y = groundY(s.lv, b.x) - 6;

    const g = groundY(s.lv, b.x);
    if (b.y >= g && b.kind !== "wave") {
      // chạm đất
      if (b.blast > 0) explode(s, b.x, g - 2, b.blast, b.dmg, b.from);
      b.life = 0;
      continue;
    }
    if (b.from === "p") {
      for (const e of s.enemies) {
        if (e.dead || b.hit.includes(e.id)) continue;
        if (inBox(b.x, b.y, boxOfEnemy(e), b.r)) {
          if (b.blast > 0) {
            explode(s, b.x, b.y, b.blast, b.dmg, "p");
            b.life = 0;
            break;
          }
          damageEnemy(s, e, b.dmg);
          b.hit.push(e.id);
          if (!b.pierce) {
            b.life = 0;
            break;
          }
        }
      }
      if (
        b.life > 0 &&
        s.boss &&
        !s.boss.dead &&
        inBox(b.x, b.y, boxOfBoss(s.boss), b.r) &&
        !b.hit.includes(-1)
      ) {
        if (b.blast > 0) explode(s, b.x, b.y, b.blast, b.dmg, "p");
        else damageBoss(s, b.dmg);
        b.hit.push(-1);
        if (!b.pierce || b.blast > 0) b.life = 0;
      }
      if (b.life > 0)
        for (const h of s.hostages)
          if (
            h.state === "tied" &&
            inBox(b.x, b.y, [h.x - 7, h.y - 16, h.x + 7, h.y], 1)
          ) {
            freeHostage(s, h);
            if (!b.pierce) b.life = 0;
          }
    } else if (!p.dead && inBox(b.x, b.y, pb, b.r)) {
      if (b.blast > 0) explode(s, b.x, b.y, b.blast, b.dmg, "e");
      else hurtPlayer(s, b.dmg);
      b.life = 0;
    }
  }
  const L = s.camX - 60;
  const R = s.camX + s.viewW + 60;
  s.bullets = s.bullets.filter(
    (b) => b.life > 0 && b.x > L && b.x < R && b.y > -80,
  );
}

// ------------------------------------------------------------ bước mô phỏng

export function step(s: GameState, inp: Input): void {
  s.events = [];
  s.shake = Math.max(0, s.shake - DT * 14);
  if (s.status !== "play") {
    s.statusT += DT;
    s.prev = { ...inp };
    return;
  }
  s.t += DT;

  updatePlayer(s, inp);
  if (s.status !== "play") {
    s.prev = { ...inp };
    return;
  }

  // máy quay: đi theo người chơi, không lùi lại; dừng ở đấu trùm
  const lv = s.lv;
  const maxCam = lv.length - s.viewW;
  if (!s.locked) {
    const want = s.player.x - s.viewW * 0.42;
    if (want > s.camX) s.camX = Math.min(maxCam, want);
    if (s.camX >= maxCam - 0.5) {
      s.camX = maxCam;
      s.locked = true;
      s.boss = newBoss(s);
      s.events.push({ type: "bossIn", name: s.boss.name });
    }
  }

  // kẻ địch xuất hiện theo mốc
  lv.spawns.forEach((sp, i) => {
    if (s.spawned[i] || s.camX + s.viewW < sp.at) return;
    s.spawned[i] = true;
    const n = sp.n ?? 1;
    for (let k = 0; k < n; k++) {
      const x =
        sp.x ??
        (sp.behind ? s.camX - 16 - k * 22 : s.camX + s.viewW + 16 + k * 22);
      spawnEnemy(s, sp.kind, x, !!sp.behind);
    }
  });

  // xe tăng không người lái: rơi xuống đất
  for (const t of s.tanks)
    if (t.alive && !t.occupied) {
      t.vx = 0;
      moveBody(s, t, DT);
    }

  updateEnemies(s);
  updateBoss(s);
  updateBullets(s);

  // đồ rơi & con tin
  for (const k of s.pickups) {
    k.t += DT;
    const g = supportY(lv, k.x, k.y + k.vy * DT, k.y, false);
    k.vy += GRAVITY * DT;
    k.y += k.vy * DT;
    if (k.y >= g) {
      k.y = g;
      k.vy = 0;
    }
  }
  for (const h of s.hostages) {
    if (h.state !== "freed") continue;
    h.t += DT;
    if (h.t > 1.2) h.x -= 70 * DT; // chạy đi
    if (h.t > 4) h.state = "gone";
  }

  s.prev = { ...inp };
}

/** Sang màn kế (giữ điểm & số mạng) */
export const nextLevel = (s: GameState, viewW: number, seed: number) =>
  newGame(s.level + 1, viewW, seed, { score: s.score, lives: s.player.lives });

/** Đổi bề rộng khung nhìn (xoay máy / đổi kích thước cửa sổ) */
export function setViewW(s: GameState, w: number) {
  s.viewW = Math.max(300, Math.min(720, w));
  if (!s.locked) s.camX = Math.min(s.camX, s.lv.length - s.viewW);
}

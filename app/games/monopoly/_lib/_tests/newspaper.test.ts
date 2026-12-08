import { test } from "node:test";
import assert from "node:assert/strict";
import { gameNews, makeEdition } from "../newspaper";

const players = [
  { id: 0, name: "An", money: 12000 },
  { id: 1, name: "Bình", money: 4000 },
  { id: 2, name: "Chi", money: 0, isBankrupt: true },
];
const tiles = [
  { id: 1, name: "Lạng Sơn", type: "PROPERTY", groupCode: "a", ownerId: 0 },
  {
    id: 2,
    name: "Cao Bằng",
    type: "PROPERTY",
    groupCode: "a",
    ownerId: 0,
    isFestival: true,
  },
  {
    id: 5,
    name: "Hà Nội",
    type: "PROPERTY",
    groupCode: "b",
    ownerId: 1,
    hasVilla: true,
  },
];

test("tin ván đấu: lễ hội, đủ bộ màu, khách sạn, dẫn đầu, phá sản", () => {
  const titles = gameNews(players, tiles).map((n) => n.title);
  assert.ok(titles.some((t) => t.includes("Lễ hội") && t.includes("Cao Bằng")));
  assert.ok(titles.some((t) => t.includes("An thâu tóm")));
  assert.ok(
    titles.some((t) => t.includes("Khách sạn") && t.includes("Hà Nội")),
  );
  assert.ok(titles.some((t) => t.includes("An dẫn đầu")));
  assert.ok(titles.some((t) => t.includes("Chi rời")));
});

test("mỗi số báo có 1 tin lớn + 5 tin nhỏ, đổi theo số", () => {
  const a = makeEdition(1, players, tiles);
  const b = makeEdition(2, players, tiles);
  assert.equal(a.items.length, 5);
  assert.notDeepEqual(a, b);
  assert.ok(!a.items.includes(a.lead));
});

test("đầu trận tiền bằng nhau: không đăng tin dẫn đầu", () => {
  const titles = gameNews(
    [
      { id: 0, name: "An", money: 10000 },
      { id: 1, name: "Bình", money: 10000 },
    ],
    [],
  ).map((n) => n.title);
  assert.ok(!titles.some((t) => t.includes("dẫn đầu")));
  assert.ok(titles.some((t) => t.includes("Phiên chợ")));
});

test("ván mới chưa ai có đất vẫn có tin", () => {
  const e = makeEdition(0, [{ id: 0, name: "An", money: 1 }], []);
  assert.ok(e.lead.title.length > 0);
  assert.equal(e.items.length, 5);
});

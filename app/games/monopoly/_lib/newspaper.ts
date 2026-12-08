/**
 * TỜ BÁO GIỮA BÀN ("Nhật báo Tỷ Phú"): mỗi lượt một số mới.
 * Tin lớn + tin nhỏ lấy từ diễn biến ván (ai dẫn đầu, lễ hội, đủ bộ màu, phá sản…),
 * xen với các mẩu "Bạn có biết" trùng kho câu đố — đọc báo giữa các lượt là ôn bài.
 * Hàm thuần, không phụ thuộc React / Three.js.
 */
import { QUIZ_FACTS } from "./quiz";

export interface NewsItem {
  title: string;
  body: string;
}
export interface Edition {
  no: number;
  lead: NewsItem;
  items: NewsItem[];
}

export interface NewsPlayer {
  id: number;
  name: string;
  money: number;
  isBankrupt?: boolean;
}
export interface NewsTile {
  id: number;
  name: string;
  type?: string;
  ownerId?: number;
  houses?: number;
  hasVilla?: boolean;
  isFestival?: boolean;
  groupCode?: string;
}

const money = (n: number) => `$${Math.round(n).toLocaleString("vi-VN")}`;

/** Tin về ván đấu, theo thứ tự quan trọng */
export function gameNews(players: NewsPlayer[], tiles: NewsTile[]): NewsItem[] {
  const news: NewsItem[] = [];
  const alive = players.filter((p) => !p.isBankrupt);
  const nameOf = (id?: number) =>
    players.find((p) => p.id === id)?.name ?? "Một nhà đầu tư";

  const fest = tiles.find((t) => t.isFestival);
  if (fest)
    news.push({
      title: `Lễ hội rực rỡ tại ${fest.name}`,
      body: `Phố xá ${fest.name} treo đèn kết hoa; tiền thuê của ${nameOf(fest.ownerId)} ở đây tăng gấp đôi.`,
    });

  // Đủ bộ màu
  const groups = new Map<string, NewsTile[]>();
  for (const t of tiles)
    if (t.type === "PROPERTY" && t.groupCode) {
      const g = groups.get(t.groupCode) ?? [];
      g.push(t);
      groups.set(t.groupCode, g);
    }
  for (const g of groups.values()) {
    const owner = g[0].ownerId;
    if (owner !== undefined && g.every((t) => t.ownerId === owner))
      news.push({
        title: `${nameOf(owner)} thâu tóm trọn dãy phố`,
        body: `Sở hữu cả ${g.map((t) => t.name).join(", ")}: khách ghé qua phải trả tiền thuê gấp đôi.`,
      });
  }

  // Khách sạn
  const villas = tiles.filter((t) => t.hasVilla);
  if (villas.length)
    news.push({
      title: `Khách sạn mới mọc lên ở ${villas[villas.length - 1].name}`,
      body: `Cả bàn cờ hiện có ${villas.length} khách sạn; giới đầu tư dè chừng khi đi ngang.`,
    });

  // Người dẫn đầu
  const rich = alive.slice().sort((a, b) => b.money - a.money);
  const last = rich[rich.length - 1];
  // Chỉ đưa tin khi thật sự có người hơn tiền (đầu trận mọi người bằng nhau)
  if (alive.length > 1 && rich[0].money > last.money) {
    news.push({
      title: `${rich[0].name} dẫn đầu thị trường`,
      body: `Tiền mặt ${money(rich[0].money)}, bỏ xa ${last.name} (${money(last.money)}).`,
    });
  }

  // Nhiều đất nhất
  const lands = alive
    .map((p) => ({ p, n: tiles.filter((t) => t.ownerId === p.id).length }))
    .sort((a, b) => b.n - a.n);
  if (lands[0] && lands[0].n > 0)
    news.push({
      title: `${lands[0].p.name} nắm nhiều đất nhất`,
      body: `Đang giữ ${lands[0].n} ô trên bàn cờ.`,
    });

  // Phá sản
  for (const p of players.filter((x) => x.isBankrupt))
    news.push({
      title: `${p.name} rời thương trường`,
      body: "Toàn bộ đất đai đã được trả về ngân hàng.",
    });

  if (news.length === 0)
    news.push({
      title: "Phiên chợ đầu tiên khai mạc",
      body: "Các nhà đầu tư tề tựu quanh bàn cờ, đất đai còn bỏ ngỏ khắp nơi.",
    });
  return news;
}

/** Soạn số báo thứ `no`: 1 tin lớn + 5 tin nhỏ (tin ván đấu xen mẩu kiến thức) */
export function makeEdition(
  no: number,
  players: NewsPlayer[],
  tiles: NewsTile[],
): Edition {
  const news = gameNews(players, tiles);
  const lead = news[no % news.length];
  const rest = news.filter((n) => n !== lead).slice(0, 2);
  const facts: NewsItem[] = [];
  for (let i = 0; facts.length < 5 - rest.length && i < QUIZ_FACTS.length; i++)
    facts.push(QUIZ_FACTS[(no * 7 + i * 13) % QUIZ_FACTS.length]);
  return { no, lead, items: [...rest, ...facts] };
}

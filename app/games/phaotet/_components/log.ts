/** Câu nhật ký cho từng sự kiện của ván (đã ẩn thông tin riêng theo người xem) */
import { KIND_INFO, kindOf, PLAY_LABEL, type PTEvent } from "../_lib/game";

const cardName = (c: number | undefined) => (c === undefined ? "1 lá" : KIND_INFO[kindOf(c)].name);

export function depthLabel(depth: number, pileCount: number): string {
  if (depth === 0) return "trên cùng";
  if (depth >= pileCount) return "dưới cùng";
  return `lá thứ ${depth + 1} từ trên xuống`;
}

export function describe(e: PTEvent, names: string[], me: number): string {
  const who = (i: number | undefined) => (i === undefined ? "?" : i === me ? "Bạn" : (names[i] ?? `Ghế ${i + 1}`));
  const N = who(e.seat);
  const T = who(e.target);
  switch (e.kind) {
    case "deal":
      return `🎴 Chia bài — ${N} đi trước`;
    case "play": {
      const k = e.cards?.length ? KIND_INFO[kindOf(e.cards[0])].name : "";
      const label = e.play === "pair" ? `đôi ${k}` : e.play === "triple" ? `bộ ba ${k}` : e.play === "five" ? "bộ năm lá sưu tầm" : PLAY_LABEL[e.play!];
      return `🃏 ${N} đánh ${label}${e.target !== undefined ? ` vào ${T}` : ""}${e.named ? ` — gọi “${KIND_INFO[e.named].name}”` : ""}`;
    }
    case "can":
      return `✋ ${N} Can!`;
    case "nullified":
      return `❌ ${PLAY_LABEL[e.play!]} của ${N} bị can — không có tác dụng`;
    case "peek":
      return e.cards ? `🔮 Bạn xem 3 lá trên cùng: ${e.cards.map((c) => KIND_INFO[kindOf(c)].name).join(", ")}` : `🔮 ${N} xem trước 3 lá trên cùng`;
    case "shuffle":
      return `🔀 ${N} xáo chồng bốc`;
    case "skip":
      return `🏃 ${N} né, không phải bốc`;
    case "attack":
      return `👉 ${N} đùn sang ${T} — phải đi ${e.turns} lượt`;
    case "steal":
      return `🫳 ${N} rút ${cardName(e.card)} của ${T}`;
    case "give":
      return `🧧 ${N} lì xì ${cardName(e.card)} cho ${T}`;
    case "take":
      return `🎯 ${N} lấy được ${e.named ? KIND_INFO[e.named].name : "1 lá"} của ${T}`;
    case "miss":
      return `💨 ${T} không có ${e.named ? KIND_INFO[e.named].name : "lá đó"}`;
    case "pick":
      return `♻️ ${N} nhặt ${cardName(e.card)} từ chồng bài`;
    case "draw":
      return e.card !== undefined ? `🂠 Bạn bốc được ${cardName(e.card)}` : `🂠 ${N} bốc 1 lá`;
    case "explode":
      return `🧨 ĐÙNG! ${N} bốc trúng Pháo Đùng`;
    case "defuse":
      return `✂️ ${N} cắt ngòi kịp`;
    case "hide":
      return e.depth !== undefined ? `🤫 Bạn giấu pháo ở vị trí thứ ${e.depth + 1} từ trên xuống` : `🤫 ${N} giấu pháo lại vào chồng bốc`;
    case "out":
      return `💥 ${N} bị pháo nổ — bị loại`;
    case "win":
      return `🏆 ${N} trụ lại cuối cùng — thắng!`;
    case "nothing":
      return `💨 Lá của ${N} không có tác dụng`;
  }
}

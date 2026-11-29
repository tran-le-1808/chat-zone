/**
 * LỜI RAO LÔ TÔ: đọc số tiếng Việt + câu rao vui (tự sáng tác, không lấy từ bài hát / gánh hát nào).
 * Cấu trúc kiểu hội chợ: câu mở → câu rao → "là con số …!".
 */

const UNITS = ["không", "một", "hai", "ba", "bốn", "năm", "sáu", "bảy", "tám", "chín"];

/** Đọc số 1–90 theo kiểu nói: 21 "hai mươi mốt", 24 "hai mươi tư", 25 "hai mươi lăm" */
export function viNumber(n: number): string {
  if (n < 10) return UNITS[n];
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (t === 1) return u === 0 ? "mười" : `mười ${u === 5 ? "lăm" : UNITS[u]}`;
  const tail = u === 0 ? "" : ` ${u === 1 ? "mốt" : u === 4 ? "tư" : u === 5 ? "lăm" : UNITS[u]}`;
  return `${UNITS[t]} mươi${tail}`;
}

/** Cách đọc tắt hội chợ hay dùng: 35 "ba lăm", 21 "hai mốt" */
export function viShort(n: number): string {
  if (n < 20) return viNumber(n);
  const t = Math.floor(n / 10);
  const u = n % 10;
  if (u === 0) return `${UNITS[t]} chục`;
  return `${UNITS[t]} ${u === 1 ? "mốt" : u === 4 ? "tư" : u === 5 ? "lăm" : UNITS[u]}`;
}

const OPENERS = [
  "Bà con cô bác ơi, số mới ra lò!",
  "Lắc lắc cái ống, bốc một con nè!",
  "Ai chờ thì chờ, ai dò thì dò!",
  "Tay bốc tay rao, số nào ra đây?",
  "Nghe cho kỹ nha bà con!",
  "Trống chiêng rộn ràng, số mới xuất hiện!",
  "Dò cho kỹ, kẻo lỡ mất vận may!",
  "Hội chợ đông vui, số này nóng hổi!",
  "Ống tre lắc lư, rơi ra con số!",
  "Coi chừng có người sắp kinh nha!",
];

/** Câu rao riêng cho một số con số (vần theo cách đọc) */
const RHYMES: Record<number, string> = {
  1: "Một mình một chợ, một gánh đi xa",
  2: "Hai người chung dù, đi giữa trời mưa",
  3: "Ba chân bốn cẳng, chạy về coi lô",
  4: "Bốn mùa xuân hạ, thu đông có nhau",
  5: "Năm ngón tay xinh, cầm tờ dò kỹ",
  6: "Sáu câu vọng cổ, ngân dài canh khuya",
  7: "Bảy sắc cầu vồng, vắt ngang đồng lúa",
  8: "Tám chuyện đầu ngõ, quên cả nồi cơm",
  9: "Chín bỏ làm mười, cười lên một cái",
  10: "Mười phân vẹn mười, ai mà chẳng thích",
  11: "Mười một que diêm, xếp thành ngôi nhà",
  12: "Mười hai bến nước, thuyền ai cập bờ",
  13: "Mười ba chưa sợ, dò tiếp đi nào",
  15: "Trăng rằm mười lăm, sáng soi sân đình",
  16: "Mười sáu trăng tròn, tuổi hồng mơ mộng",
  18: "Mười tám đôi mươi, nụ cười rạng rỡ",
  20: "Hai chục quả cau, mang sang nhà gái",
  21: "Hai mốt nắng lên, phơi lúa sân nhà",
  22: "Hai hai con vịt, lạch bạch ra đồng",
  24: "Hai tư giờ nữa, mới tới phiên chợ",
  25: "Hai lăm cái nón, che nắng ruộng dưa",
  27: "Hai bảy hạt mưa, rơi trên mái lá",
  30: "Ba chục trái xoài, chín vàng đầu ngõ",
  33: "Ba ba bò chậm, mà vẫn tới nơi",
  35: "Ba lăm con dế, gáy râm ran đêm",
  36: "Ba sáu phố phường, người đi tấp nập",
  40: "Bốn chục bông lúa, trĩu hạt vàng ươm",
  44: "Bốn tư con cá, quẫy đuôi dưới ao",
  45: "Bốn lăm cánh diều, bay cao bay xa",
  49: "Bốn chín chưa qua, năm ba đã tới",
  50: "Năm chục ông Táo, cưỡi cá về trời",
  53: "Năm ba con gà, gáy vang sáng sớm",
  55: "Năm lăm năm lăm, đẹp như trăng rằm",
  57: "Năm bảy cái thúng, đựng đầy khoai lang",
  60: "Sáu chục mâm cỗ, mời cả xóm ăn",
  63: "Sáu ba tỉnh thành, đâu đâu cũng vui",
  66: "Sáu sáu thuận buồm, xuôi gió ra khơi",
  68: "Sáu tám lộc phát, năm mới phát tài",
  70: "Bảy chục tuổi rồi, vẫn mê lô tô",
  72: "Bảy hai phép thần, biến hoá khôn lường",
  77: "Bảy bảy cây dừa, nghiêng nghiêng bờ kênh",
  79: "Bảy chín thần tài, ghé thăm nhà ai",
  80: "Tám chục chiếc ghe, chở đầy trái cây",
  81: "Tám mốt con cò, bay về đồng xa",
  86: "Tám sáu phát lộc, tiền vô như nước",
  88: "Tám tám phát phát, cả năm sung túc",
  89: "Tám chín sắp chạm, con số cuối cùng",
  90: "Chín chục tròn trịa, số cuối trong ống",
};

const WAIT_LINES = ["Có người chờ rồi bà con ơi!", "Ui chao, bên kia đang chờ kìa!", "Chờ rồi chờ rồi, căng quá trời!", "Có người nín thở chờ số nè!"];
const KINH_LINES = ["Kinh rồi! Kinh rồi! Dừng tay dò lại!", "Ai kinh đó? Đưa tờ lên kiểm tra nào!", "Kinh! Chúc mừng, hũ xu về tay rồi!"];
const FALSE_LINES = ["Kinh sai rồi! Phạt chờ ba số nha!", "Ối, chưa đủ hàng mà kinh, phạt nha!"];

/** Câu rao riêng của một số (cố định, để thu sẵn giọng đọc) */
export function numberLine(n: number): string {
  const rhyme = RHYMES[n];
  const name = viNumber(n);
  const short = viShort(n);
  const tail = short !== name ? `${short}, ${name}` : name;
  return rhyme ? `${rhyme}… là con số ${tail}!` : `Con số ${tail}! ${short.charAt(0).toUpperCase()}${short.slice(1)} đây bà con ơi!`;
}

/**
 * Mọi câu rao có giọng thu sẵn, theo mã: open-i, num-n, wait-i, kinh-i, false-i.
 * Đổi câu ở đây thì chạy lại `npm run loto:voice` để thu lại giọng (câu không đổi được giữ nguyên).
 */
export const VOICE_LINES: Record<string, string> = Object.fromEntries([
  ...OPENERS.map((t, i) => [`open-${i}`, t]),
  ...Array.from({ length: 90 }, (_, i) => [`num-${i + 1}`, numberLine(i + 1)]),
  ...WAIT_LINES.map((t, i) => [`wait-${i}`, t]),
  ...KINH_LINES.map((t, i) => [`kinh-${i}`, t]),
  ...FALSE_LINES.map((t, i) => [`false-${i}`, t]),
]);

export interface CallLine {
  /** Câu hiện trên màn hình (cũng là câu đọc dự phòng bằng giọng trình duyệt) */
  text: string;
  /** Mã các đoạn giọng thu sẵn, đọc lần lượt */
  clips: string[];
}

/** Câu rao khi bốc số n; withOpener = thêm câu mở đầu (khi nhịp rao đủ chậm) */
export function callLine(n: number, rng: () => number = Math.random, withOpener = true): CallLine {
  if (!withOpener) return { text: numberLine(n), clips: [`num-${n}`] };
  const i = Math.floor(rng() * OPENERS.length);
  return { text: `${OPENERS[i]} ${numberLine(n)}`, clips: [`open-${i}`, `num-${n}`] };
}

const lineOf = (prefix: string, xs: readonly string[], rng: () => number): CallLine => {
  const i = Math.floor(rng() * xs.length);
  return { text: xs[i], clips: [`${prefix}-${i}`] };
};
export const waitLine = (rng: () => number = Math.random) => lineOf("wait", WAIT_LINES, rng);
export const kinhLine = (rng: () => number = Math.random) => lineOf("kinh", KINH_LINES, rng);
export const falseLine = (rng: () => number = Math.random) => lineOf("false", FALSE_LINES, rng);

/** Các trợ lý AI trong khung chat: mỗi bot một đường dẫn riêng (?conversationId=…) và lịch sử riêng */
export type AIBot = "gemini" | "deepseek";

export interface AIBotInfo {
  id: AIBot;
  /** giá trị ?conversationId= trên URL */
  route: string;
  name: string;
  tagline: string;
  about: string;
  /** nền ảnh đại diện (lớp Tailwind) */
  avatar: string;
  /** false = ẩn khỏi giao diện (vd. tài khoản API chưa nạp tiền) */
  enabled: boolean;
}

export const AI_BOTS: Record<AIBot, AIBotInfo> = {
  gemini: {
    id: "gemini",
    route: "ai-chat",
    name: "Gemini AI",
    tagline: "Hỏi tôi bất kỳ điều gì…",
    about: "Gemini AI có thể trả lời câu hỏi, giải thích kiến thức, gợi ý ý tưởng và trò chuyện bằng tiếng Việt.",
    avatar: "bg-linear-to-br from-[#0d9488] to-[#0e7490] shadow-[0_6px_14px_-6px_rgb(13_148_136/0.6)]",
    enabled: true,
  },
  deepseek: {
    id: "deepseek",
    route: "ai-deepseek",
    name: "DeepSeek",
    tagline: "Giỏi lập trình, toán và suy luận…",
    about: "DeepSeek mạnh về lập trình, toán và suy luận nhiều bước, trò chuyện được bằng tiếng Việt.",
    avatar: "bg-linear-to-br from-[#4d6bfe] to-[#3346c9] shadow-[0_6px_14px_-6px_rgb(77_107_254/0.6)]",
    // tạm ẩn; bật lại bằng NEXT_PUBLIC_AI_DEEPSEEK=1 trong .env rồi khởi động lại web
    enabled: process.env.NEXT_PUBLIC_AI_DEEPSEEK === "1",
  },
};

/** Các bot đang hiện trên giao diện */
export const AI_BOT_LIST: AIBotInfo[] = Object.values(AI_BOTS).filter((b) => b.enabled);

/** "ai-chat" -> gemini, "ai-deepseek" -> deepseek (nếu đang bật), còn lại null */
export function aiBotOfRoute(conversationId: string | null | undefined): AIBot | null {
  return AI_BOT_LIST.find((b) => b.route === conversationId)?.id ?? null;
}

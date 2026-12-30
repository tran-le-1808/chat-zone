"use client";

import { useAppSelector } from "@/redux/hooks";
import type { AIMessage } from "@/redux/features/aiSlice";
import type { Attachment, Message } from "@/types/chat";
import UserAvatar from "@/components/ui/UserAvatar";
import { Bot, Download, FileText, Users, X } from "lucide-react";
import { AI_BOTS, type AIBot } from "@/lib/aiBots";
import { displayEmail } from "@/lib/guest";
import { mediaUrl } from "@/lib/mediaUrl";
import SharedImages from "./SharedImages";

const formatSize = (bytes?: number) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

/**
 * Thông tin cuộc trò chuyện: người / thành viên nhóm, ảnh & tệp ĐÃ CHIA SẺ THẬT
 * (lấy từ các tin nhắn đã tải). Màn hình lớn: cột bên phải; nhỏ hơn: ngăn trượt.
 */
export default function RightSidebar({
  messages,
  isAI,
  aiBot = "gemini",
  open,
  onClose,
}: {
  messages: Message[] | AIMessage[];
  isAI: boolean;
  aiBot?: AIBot;
  /** Ngăn trượt đang mở (màn hình < xl) */
  open: boolean;
  onClose: () => void;
}) {
  const { selectedConversation } = useAppSelector((state) => state.chat);
  const { user } = useAppSelector((state) => state.auth);
  const { onlineUsers } = useAppSelector((state) => state.users);

  const attachments: Attachment[] = (messages as Message[]).flatMap(
    (m) => m.attachments ?? [],
  );
  const files = attachments
    .filter((a) => !a.type.startsWith("image") && !a.type.startsWith("video"))
    .reverse();

  const partner = selectedConversation?.isGroup
    ? null
    : selectedConversation?.participants?.find((p) => p._id !== user?._id);
  const bot = AI_BOTS[aiBot];
  const title = isAI
    ? bot.name
    : selectedConversation?.isGroup
      ? selectedConversation.groupName
      : partner?.name;

  const content = (
    <div className="flex h-full flex-col overflow-y-auto p-5">
      {/* Hồ sơ */}
      <div className="flex flex-col items-center px-4 pb-5 pt-4 text-center">
        {isAI ? (
          <div className={`flex h-20 w-20 items-center justify-center rounded-full text-white ${bot.avatar}`}>
            <Bot className="h-10 w-10" aria-hidden />
          </div>
        ) : (
          <UserAvatar
            name={title}
            src={
              selectedConversation?.isGroup
                ? selectedConversation.groupAvatar
                : partner?.avatar
            }
            size={80}
            online={partner ? onlineUsers.includes(partner._id) : undefined}
            className="relative"
          />
        )}
        <h3 className="mt-3 text-lg font-semibold">{title || "—"}</h3>
        <p className="text-sm text-fg-muted">
          {isAI
            ? "Trợ lý AI · luôn sẵn sàng"
            : selectedConversation?.isGroup
              ? `Nhóm · ${selectedConversation.participants?.length ?? 0} thành viên`
              : displayEmail(partner?.email) ||
                (partner && onlineUsers.includes(partner._id)
                  ? "Đang hoạt động"
                  : "Ngoại tuyến")}
        </p>
      </div>

      {/* Thành viên nhóm */}
      {!isAI && selectedConversation?.isGroup && (
        <section className="mt-4 border-t border-line pt-5">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            <Users className="h-4 w-4" aria-hidden />
            Thành viên
          </h4>
          <div className="space-y-2">
            {selectedConversation.participants?.map((p) => (
              <div
                key={p._id}
                className="flex items-center gap-3 rounded-2xl bg-surface-2 p-2"
              >
                <UserAvatar
                  name={p.name}
                  src={p.avatar}
                  size={36}
                  online={onlineUsers.includes(p._id)}
                />
                <span className="truncate text-sm font-semibold">
                  {p.name}
                  {p._id === user?._id && (
                    <span className="ml-1 text-xs text-fg-muted">(bạn)</span>
                  )}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ảnh đã chia sẻ (lấy từ máy chủ, 5 ảnh mỗi lần, bấm để xem trong modal) */}
      {!isAI && selectedConversation?._id && (
        <SharedImages
          key={selectedConversation._id}
          conversationId={selectedConversation._id}
          messages={messages as Message[]}
        />
      )}

      {/* Tệp */}
      {!isAI && (
        <section className="mt-4 border-t border-line pt-5">
          <h4 className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
            <FileText className="h-4 w-4" aria-hidden />
            Tệp
            <span className="ml-auto text-xs font-semibold normal-case tracking-normal text-fg-muted">
              {files.length}
            </span>
          </h4>
          {files.length ? (
            <div className="space-y-2">
              {files.slice(0, 20).map((f, i) => (
                <a
                  key={`${f.url}-${i}`}
                  href={mediaUrl(f.url)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3 transition hover:bg-surface-3"
                >
                  <FileText className="h-5 w-5 shrink-0 text-accent" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{f.name}</p>
                    <p className="text-xs text-fg-muted">
                      {formatSize(f.size)}
                    </p>
                  </div>
                  <Download className="h-4 w-4 shrink-0 text-fg-muted" />
                </a>
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-line py-5 text-center text-xs text-fg-muted">
              Chưa có tệp nào
            </p>
          )}
        </section>
      )}

      {isAI && (
        <p className="mt-6 rounded-2xl bg-surface-2 p-4 text-sm leading-relaxed text-fg-muted">
          {bot.about}
        </p>
      )}
    </div>
  );

  // Chưa chọn cuộc trò chuyện: không hiện cột thông tin rỗng ("?" / "—")
  if (!isAI && !selectedConversation) return null;

  return (
    <>
      {/* Màn hình lớn: cột cố định */}
      <aside className="hidden w-[320px] shrink-0 overflow-hidden rounded-2xl border border-line/70 bg-surface shadow-soft xl:block">
        {content}
      </aside>

      {/* Màn hình nhỏ hơn: ngăn trượt từ phải */}
      <div
        className={`fixed inset-0 z-50 xl:hidden ${open ? "" : "pointer-events-none"}`}
        aria-hidden={!open}
        inert={!open}
      >
        <div
          onClick={onClose}
          className={`absolute inset-0 bg-overlay backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        />
        <aside
          className={`absolute right-0 top-0 h-full w-[88%] max-w-sm border-l border-line bg-surface shadow-pop transition-transform duration-300 ${
            open ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thông tin"
            className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
          {content}
        </aside>
      </div>
    </>
  );
}

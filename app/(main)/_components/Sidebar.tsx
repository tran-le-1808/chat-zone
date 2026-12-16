"use client";

import { AI_BOT_LIST, type AIBot } from "@/lib/aiBots";
import { useEffect, useRef, useState } from "react";
import { useAppSelector } from "@/redux/hooks";
import { Conversation } from "@/types/chat";
import { relativeTimeVi } from "@/lib/timeVi";
import UserAvatar from "@/components/ui/UserAvatar";
import {
  Bot,
  ChevronDown,
  Loader2,
  MessageSquarePlus,
  MessagesSquare,
  Search,
  Users,
} from "lucide-react";

interface SidebarProps {
  conversations: Conversation[];
  selectedConversationId?: string;
  hasMore: boolean;
  /** Đang tải thêm trang tiếp theo */
  loadingMore?: boolean;
  onSelectConversation: (conversation: Conversation) => void;
  onSearch: (keyword: string) => void;
  onLoadMore: () => void;
  onNewChat: () => void;
  onCreateGroup: () => void;
  onSelectAiChat?: (bot: AIBot) => void;
}

export default function Sidebar({
  conversations,
  selectedConversationId,
  hasMore,
  loadingMore = false,
  onSelectConversation,
  onSearch,
  onLoadMore,
  onNewChat,
  onCreateGroup,
  onSelectAiChat,
}: SidebarProps) {
  const { user } = useAppSelector((state) => state.auth);
  const { onlineUsers } = useAppSelector((state) => state.users);
  // Chỉ để chọn lời nhắn khi danh sách trống (đang tìm hay chưa có hội thoại)
  const [search, setSearch] = useState("");

  // TỰ TẢI THÊM khi mốc cuối danh sách lọt vào vùng nhìn (cách đáy ~200px)
  const listRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const onLoadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    onLoadMoreRef.current = onLoadMore;
  }, [onLoadMore]);
  useEffect(() => {
    const root = listRef.current;
    const target = sentinelRef.current;
    if (!root || !target || !hasMore || loadingMore) return;
    // Tạo lại observer sau mỗi lần nạp: nếu danh sách vẫn chưa đầy khung,
    // mốc vẫn đang hiện -> observer mới báo ngay và nạp tiếp trang sau.
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((en) => en.isIntersecting)) onLoadMoreRef.current();
      },
      { root, rootMargin: "0px 0px 200px 0px" },
    );
    io.observe(target);
    return () => io.disconnect();
  }, [hasMore, loadingMore, conversations.length]);

  return (
    <div className="flex h-full w-full flex-col bg-surface">
      {/* TIÊU ĐỀ + HÀNH ĐỘNG + TÌM KIẾM */}
      <div className="space-y-3 px-3 pb-3 pt-4 sm:px-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-bold tracking-tight">Tin nhắn</h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onCreateGroup}
              aria-label="Tạo nhóm"
              title="Tạo nhóm"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-fg-muted transition duration-200 hover:bg-surface-2 hover:text-fg active:scale-95"
            >
              <Users className="h-[18px] w-[18px]" aria-hidden />
            </button>
            <button
              type="button"
              onClick={onNewChat}
              aria-label="Trò chuyện mới"
              title="Trò chuyện mới"
              className="flex h-9 items-center gap-1.5 rounded-xl bg-brand px-3 text-sm font-semibold text-on-primary shadow-brand transition duration-200 hover:brightness-110 active:scale-95"
            >
              <MessageSquarePlus className="h-4 w-4" aria-hidden />
              <span>Mới</span>
            </button>
          </div>
        </div>

        <label className="flex h-10 items-center gap-2 rounded-xl border border-transparent bg-surface-2 px-3 transition duration-200 focus-within:border-primary/50 focus-within:bg-surface focus-within:ring-4 focus-within:ring-primary/10">
          <Search className="h-4 w-4 shrink-0 text-fg-subtle" aria-hidden />
          <input
            type="search"
            aria-label="Tìm cuộc trò chuyện"
            placeholder="Tìm cuộc trò chuyện…"
            onChange={(e) => {
              setSearch(e.target.value);
              onSearch(e.target.value);
            }}
            className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
          />
        </label>
      </div>

      {/* DANH SÁCH */}
      <div
        ref={listRef}
        className="flex-1 space-y-0.5 overflow-y-auto px-2 pb-4"
        aria-busy={loadingMore}
      >
        {/* TRỢ LÝ AI (luôn ở đầu) */}
        {AI_BOT_LIST.map((bot) => {
          const selected = selectedConversationId === bot.route;
          return (
            <button
              key={bot.id}
              type="button"
              onClick={() => onSelectAiChat?.(bot.id)}
              aria-current={selected ? "true" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition duration-200 active:scale-[0.99] ${
                selected ? "bg-ai-soft ring-1 ring-ai/20" : "hover:bg-surface-2"
              }`}
            >
              <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white ${bot.avatar}`}>
                <Bot className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="truncate font-semibold">{bot.name}</h3>
                  <span className="rounded-md bg-ai-soft px-1.5 py-0.5 text-[11px] font-semibold text-ai">
                    Trợ lý
                  </span>
                </div>
                <p className="truncate text-sm text-fg-muted">{bot.tagline}</p>
              </div>
            </button>
          );
        })}

        <p className="px-2.5 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-fg-subtle">
          Hội thoại
          <span className="ml-1.5 font-medium normal-case tracking-normal">
            ({conversations.length})
          </span>
        </p>

        {conversations.length === 0 && (
          <div className="mx-1 mt-1 flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-soft text-accent ring-8 ring-primary-soft/40">
              <MessagesSquare aria-hidden className="h-5 w-5" />
            </span>
            <p className="font-semibold">
              {search ? "Không tìm thấy cuộc trò chuyện" : "Chưa có cuộc trò chuyện"}
            </p>
            <p className="text-sm text-fg-muted">
              {search
                ? "Thử tìm bằng tên khác nhé."
                : "Bấm “Mới” để nhắn tin hoặc tạo nhóm với bạn bè."}
            </p>
          </div>
        )}

        {conversations.map((conversation) => {
          const isSelected = selectedConversationId === conversation._id;
          const mySetting = conversation.participantsSettings?.find(
            (setting) => setting.userId === user?._id,
          );
          const unreadCount = mySetting?.unreadCount || 0;
          const hasUnread = unreadCount > 0 && !isSelected;

          // Người trò chuyện cùng (hội thoại 1-1)
          const otherUser = conversation.isGroup
            ? null
            : conversation.participants?.find((p) => p._id !== user?._id);
          const displayName = conversation.isGroup
            ? conversation.groupName
            : otherUser?.name;
          const avatarUrl = conversation.isGroup
            ? conversation.groupAvatar
            : otherUser?.avatar;
          const online = otherUser
            ? onlineUsers.includes(otherUser._id)
            : undefined;

          return (
            <button
              type="button"
              key={conversation._id}
              onClick={() => onSelectConversation(conversation)}
              aria-current={isSelected ? "true" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition duration-200 active:scale-[0.99] ${
                isSelected ? "bg-primary-soft ring-1 ring-primary/15" : "hover:bg-surface-2"
              }`}
            >
              <div className="relative">
                <UserAvatar
                  name={displayName}
                  src={avatarUrl}
                  size={48}
                  online={online ? true : undefined}
                  ringClassName="border-surface"
                />
                {conversation.isGroup && (
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full border-2 border-surface bg-surface-3 text-fg-muted">
                    <Users className="h-2.5 w-2.5" strokeWidth={3} aria-hidden />
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className={`truncate ${hasUnread ? "font-bold" : "font-semibold"}`}
                  >
                    {displayName}
                  </h3>
                  <span
                    className={`shrink-0 text-xs ${hasUnread ? "font-semibold text-accent" : "text-fg-subtle"}`}
                  >
                    {relativeTimeVi(conversation.lastMessageAt)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p
                    className={`truncate text-sm ${hasUnread ? "font-medium text-fg" : "text-fg-muted"}`}
                  >
                    {conversation.lastMessage || "Chưa có tin nhắn"}
                  </p>
                  {hasUnread && (
                    <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand px-1.5 text-[11px] font-bold text-on-primary shadow-brand">
                      {unreadCount > 99 ? "99+" : unreadCount}
                      <span className="sr-only"> tin chưa đọc</span>
                    </span>
                  )}
                </div>
              </div>
            </button>
          );
        })}

        {/* Mốc cuối danh sách cho tự tải thêm */}
        <div ref={sentinelRef} aria-hidden className="h-px" />

        {loadingMore ? (
          <div
            role="status"
            className="flex h-10 items-center justify-center gap-2 text-sm text-fg-subtle"
          >
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
            Đang tải thêm…
          </div>
        ) : (
          hasMore && (
            // Dự phòng (bàn phím / trình duyệt không hỗ trợ IntersectionObserver)
            <button
              type="button"
              onClick={onLoadMore}
              className="mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl text-sm font-medium text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg"
            >
              <ChevronDown className="h-4 w-4" aria-hidden />
              Tải thêm
            </button>
          )
        )}
      </div>
    </div>
  );
}

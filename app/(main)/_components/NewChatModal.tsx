"use client";

import useDebounce from "@/hooks/useDebounce";
import { displayEmail } from "@/lib/guest";
import { socket } from "@/lib/socket";
import {
  createConversation,
  setSelectedConversation,
  setSelectedUser,
} from "@/redux/features/chatSlice";
import { searchUsers } from "@/redux/features/userSlice";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import UserAvatar from "@/components/ui/UserAvatar";
import {
  MessageCircle,
  MessageSquarePlus,
  Search,
  UserSearch,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { goToConversation } from "@/lib/chatNav";

interface NewChatModalProps {
  open: boolean;

  onClose: () => void;
}

export default function NewChatModal({
  open,

  onClose,
}: NewChatModalProps) {
  const dispatch = useAppDispatch();

  const { users, loading } = useAppSelector((state) => state.users);
  const { user } = useAppSelector((state) => state.auth);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 300);

  const onStartChat = async (selectedUserId: string) => {
    const selectedUser = users.find((u) => u._id === selectedUserId);

    if (!selectedUser) return;

    const result = await dispatch(
      createConversation({
        receiverId: selectedUserId,
      }),
    );

    if (createConversation.fulfilled.match(result)) {
      dispatch(setSelectedConversation(result.payload));

      dispatch(setSelectedUser(selectedUser));

      if (!socket.connected) {
        socket.connect();
      }

      socket.emit("joinConversation", result.payload._id);

      // Đồng bộ URL với hội thoại mới (tránh bị chọn lại hội thoại cũ theo URL;
      // trên điện thoại chuyển thẳng sang khung chat)
      goToConversation(result.payload._id);
      onClose();
    }
  };

  useEffect(() => {
    if (open) {
      dispatch(
        searchUsers({
          keyword: debouncedSearch,
          currentUserId: user?._id,
        }),
      );
    }
  }, [dispatch, open, debouncedSearch, user?._id]);

  // Esc = đóng
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex animate-overlay-in items-end justify-center bg-overlay backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Trò chuyện mới"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88dvh] w-full max-w-lg animate-dialog-in flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-pop sm:rounded-2xl"
      >
        {/* TIÊU ĐỀ */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-on-primary shadow-brand">
              <MessageSquarePlus className="h-5 w-5" />
            </span>
            Trò chuyện mới
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* TÌM KIẾM */}
        <div className="p-4">
          <label className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3 py-3 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
            <Search className="h-4 w-4 text-fg-muted" />
            <input
              autoFocus
              type="search"
              aria-label="Tìm người dùng theo tên hoặc email"
              placeholder="Tìm theo tên hoặc email…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
            />
          </label>
        </div>

        {/* NGƯỜI DÙNG */}
        <div className="min-h-[240px] flex-1 space-y-2 overflow-y-auto px-4 pb-5">
          {loading ? (
            [1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex animate-pulse items-center gap-3 rounded-2xl bg-surface-2 p-3"
              >
                <div className="h-11 w-11 rounded-full bg-surface-3" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-32 rounded bg-surface-3" />
                  <div className="h-3 w-44 rounded bg-surface-2" />
                </div>
              </div>
            ))
          ) : users.length ? (
            users.map((u) => (
              <div
                key={u._id}
                className="flex items-center justify-between gap-3 rounded-2xl bg-surface-2 p-3 transition hover:bg-surface-3"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <UserAvatar name={u.name} src={u.avatar} size={44} />
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{u.name}</h3>
                    <p className="truncate text-xs text-fg-muted">{displayEmail(u.email)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onStartChat(u._id)}
                  className="flex shrink-0 items-center gap-1.5 rounded-xl bg-brand px-3.5 py-2 text-sm font-semibold text-on-primary shadow-brand transition duration-200 hover:brightness-110 active:scale-95"
                >
                  <MessageCircle className="h-4 w-4" />
                  Nhắn tin
                </button>
              </div>
            ))
          ) : (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-fg-muted">
              <UserSearch className="h-8 w-8 text-fg-muted" />
              Không tìm thấy người dùng
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

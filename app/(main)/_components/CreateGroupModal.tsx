"use client";

import { useEffect, useState } from "react";
import UserAvatar from "@/components/ui/UserAvatar";
import {
  AlertCircle,
  Check,
  Loader2,
  Search,
  UserSearch,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { displayEmail } from "@/lib/guest";
import useDebounce from "@/hooks/useDebounce";
import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { searchUsers, SearchUser } from "@/redux/features/userSlice";
import {
  createGroup,
  setSelectedConversation,
} from "@/redux/features/chatSlice";
import { goToConversation } from "@/lib/chatNav";

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
}

export default function CreateGroupModal({
  open,
  onClose,
}: CreateGroupModalProps) {
  const dispatch = useAppDispatch();

  const { users, loading } = useAppSelector((state) => state.users);
  const { user } = useAppSelector((state) => state.auth);
  const { creatingGroup } = useAppSelector((state) => state.chat);

  const [groupName, setGroupName] = useState("");
  const [search, setSearch] = useState("");
  const [selectedUsers, setSelectedUsers] = useState<SearchUser[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const debouncedSearch = useDebounce(search, 300);

  // Hàm handleClose dùng để reset state và đóng modal
  const handleClose = () => {
    setGroupName("");
    setSearch("");
    setSelectedUsers([]);
    setErrorMsg(null);
    onClose();
  };

  // Fetch danh sách user tương tự NewChatModal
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
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setGroupName("");
      setSearch("");
      setSelectedUsers([]);
      setErrorMsg(null);
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleToggleSelectUser = (selectedUser: SearchUser) => {
    setSelectedUsers((prev) => {
      const exists = prev.some((u) => u._id === selectedUser._id);
      if (exists) {
        return prev.filter((u) => u._id !== selectedUser._id);
      } else {
        return [...prev, selectedUser];
      }
    });
  };

  const handleCreateGroup = async () => {
    if (!groupName.trim()) {
      setErrorMsg("Vui lòng nhập tên nhóm!");
      return;
    }

    if (selectedUsers.length < 2) {
      setErrorMsg("Vui lòng chọn từ 2 thành viên trở lên!");
      return;
    }

    if (!user?._id) {
      setErrorMsg("Không tìm thấy thông tin tài khoản hiện tại!");
      return;
    }

    setErrorMsg(null);

    // Tạo payload JSON khớp với Backend DTO
    const payload = {
      adminId: user._id,
      groupName: groupName.trim(),
      participants: selectedUsers.map((u) => u._id),
    };

    try {
      const resultAction = await dispatch(createGroup(payload));

      if (createGroup.fulfilled.match(resultAction)) {
        const newGroup = resultAction.payload;
        dispatch(setSelectedConversation(newGroup));
        goToConversation(newGroup._id);
        handleClose();
      } else {
        setErrorMsg((resultAction.payload as string) || "Tạo nhóm thất bại!");
      }
    } catch {
      setErrorMsg("Có lỗi xảy ra, vui lòng thử lại!");
    }
  };

  const displayedUsers = users.slice(0, 10);
  const isButtonDisabled =
    creatingGroup || selectedUsers.length < 2 || !groupName.trim();

  return (
    <div
      className="fixed inset-0 z-50 flex animate-overlay-in items-end justify-center bg-overlay backdrop-blur-sm sm:items-center sm:p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Tạo nhóm"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92dvh] w-full max-w-lg animate-dialog-in flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-pop sm:rounded-2xl"
      >
        {/* TIÊU ĐỀ */}
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-soft text-accent">
              <Users className="h-5 w-5" />
            </span>
            Tạo nhóm
          </h2>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Đóng"
            className="flex h-9 w-9 items-center justify-center rounded-xl text-fg-muted transition hover:bg-surface-2 hover:text-fg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* NỘI DUNG */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
          {errorMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-danger-soft p-3 text-sm text-danger">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          <div>
            <label
              htmlFor="group-name"
              className="mb-1.5 block text-sm font-semibold text-fg-muted"
            >
              Tên nhóm
            </label>
            <input
              id="group-name"
              autoFocus
              maxLength={60}
              placeholder="VD: Hội bạn thân Sài Gòn"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-fg outline-none placeholder:text-fg-subtle focus:border-primary focus:ring-4 focus:ring-primary/15"
            />
          </div>

          <div>
            <div className="mb-1.5 flex items-center justify-between text-sm font-semibold text-fg-muted">
              <span>
                Thêm thành viên{" "}
                <span className="font-normal text-fg-muted">(ít nhất 2)</span>
              </span>
              <span className="rounded-full bg-primary-soft px-2 py-0.5 text-xs font-semibold text-accent">
                Đã chọn {selectedUsers.length}
              </span>
            </div>
            <label className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-3 py-3 focus-within:border-primary focus-within:ring-4 focus-within:ring-primary/15">
              <Search className="h-4 w-4 text-fg-muted" />
              <input
                type="search"
                aria-label="Tìm thành viên theo tên hoặc email"
                placeholder="Tìm theo tên hoặc email…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-transparent text-sm text-fg outline-none placeholder:text-fg-subtle"
              />
            </label>
          </div>

          {selectedUsers.length > 0 && (
            <div className="flex max-h-24 flex-wrap gap-2 overflow-y-auto">
              {selectedUsers.map((u) => (
                <span
                  key={u._id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary-soft py-1 pl-1 pr-1.5 text-xs font-semibold text-accent"
                >
                  <UserAvatar name={u.name} src={u.avatar} size={20} />
                  {u.name}
                  <button
                    type="button"
                    aria-label={`Bỏ ${u.name}`}
                    onClick={() => handleToggleSelectUser(u)}
                    className="rounded-full p-0.5 hover:bg-surface-2 hover:text-fg"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="space-y-2">
            {loading ? (
              [1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex animate-pulse items-center gap-3 rounded-2xl bg-surface-2 p-3"
                >
                  <div className="h-10 w-10 rounded-full bg-surface-3" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-32 rounded bg-surface-3" />
                    <div className="h-3 w-44 rounded bg-surface-2" />
                  </div>
                </div>
              ))
            ) : displayedUsers.length ? (
              displayedUsers.map((item) => {
                const isSelected = selectedUsers.some(
                  (u) => u._id === item._id,
                );
                return (
                  <button
                    type="button"
                    key={item._id}
                    onClick={() => handleToggleSelectUser(item)}
                    aria-pressed={isSelected}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left transition ${
                      isSelected
                        ? "border border-primary/50 bg-primary-soft"
                        : "border border-transparent bg-surface-2 hover:bg-surface-3"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <UserAvatar
                        name={item.name}
                        src={item.avatar}
                        size={40}
                      />
                      <div className="min-w-0">
                        <h3 className="truncate font-semibold">{item.name}</h3>
                        <p className="truncate text-xs text-fg-muted">
                          {displayEmail(item.email)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border-2 transition ${
                        isSelected
                          ? "border-primary bg-primary text-on-primary"
                          : "border-line"
                      }`}
                    >
                      {isSelected && (
                        <Check className="h-4 w-4" strokeWidth={3} />
                      )}
                    </span>
                  </button>
                );
              })
            ) : (
              <div className="flex flex-col items-center gap-2 py-8 text-center text-sm text-fg-muted">
                <UserSearch className="h-8 w-8 text-fg-muted" />
                Không tìm thấy người dùng
              </div>
            )}
          </div>
        </div>

        {/* NÚT */}
        <div className="flex gap-2 border-t border-line p-4 pb-[max(16px,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={handleClose}
            className="flex-1 rounded-xl px-4 py-2.5 font-semibold text-fg-muted transition hover:bg-surface-2 sm:flex-none"
          >
            Huỷ
          </button>
          <button
            type="button"
            disabled={isButtonDisabled}
            onClick={handleCreateGroup}
            className="flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-5 text-sm font-semibold text-on-primary shadow-brand transition duration-200 hover:brightness-110 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-3 disabled:text-fg-subtle disabled:shadow-none disabled:hover:brightness-100 disabled:active:scale-100 sm:ml-auto sm:flex-none"
          >
            {creatingGroup ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UsersRound className="h-4 w-4" />
            )}
            {creatingGroup ? "Đang tạo…" : "Tạo nhóm"}
          </button>
        </div>
      </div>
    </div>
  );
}

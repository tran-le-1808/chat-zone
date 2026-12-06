"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import {
  Bug,
  Gamepad2,
  Heart,
  Lightbulb,
  Loader2,
  MessageSquarePlus,
  Send,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import API from "@/lib/api";
import { relativeTimeVi } from "@/lib/timeVi";
import { kit } from "@/components/ui/kit";
import UserAvatar from "@/components/ui/UserAvatar";
import { confirmDialog } from "@/components/ui/ConfirmDialog";

type Category = "idea" | "bug" | "game" | "other";

interface Feedback {
  _id: string;
  author: { _id: string; name: string; avatar?: string };
  content: string;
  category: Category;
  likeCount: number;
  likedByMe: boolean;
  mine: boolean;
  createdAt?: string;
}

interface Page {
  items: Feedback[];
  total: number;
  page: number;
  limit: number;
}

const MAX_LEN = 1000;
const PAGE_SIZE = 20;

const CATEGORIES: {
  id: Category;
  label: string;
  icon: LucideIcon;
  color: string;
}[] = [
  { id: "idea", label: "Ý tưởng", icon: Lightbulb, color: "light-dark(#b45309, #fbbf24)" },
  { id: "game", label: "Trò chơi", icon: Gamepad2, color: "light-dark(#15803d, #4ade80)" },
  { id: "bug", label: "Báo lỗi", icon: Bug, color: "light-dark(#b91c1c, #f87171)" },
  { id: "other", label: "Khác", icon: MessageSquarePlus, color: "light-dark(#1d4ed8, #7aa7ff)" },
];
const catOf = (id: Category) =>
  CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[3];

/** Lỗi validate của server trả về dạng [{ field: "thông báo" }] */
function errorText(e: unknown, fallback: string): string {
  if (axios.isAxiosError<{ message?: unknown }>(e)) {
    const m = e.response?.data?.message;
    if (typeof m === "string") return m;
    if (Array.isArray(m)) {
      const first: unknown = m[0];
      if (typeof first === "string") return first;
      if (first && typeof first === "object")
        return String(Object.values(first)[0] ?? fallback);
    }
  }
  return fallback;
}

export default function FeedbackPage() {
  const [items, setItems] = useState<Feedback[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState("");
  const [category, setCategory] = useState<Category>("idea");
  const [sending, setSending] = useState(false);

  const load = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const { data } = await API.get<Page>("/feedback", {
        params: { page: p, limit: PAGE_SIZE },
      });
      setItems((prev) =>
        p === 1
          ? data.items
          : [
              ...prev,
              ...data.items.filter((x) => !prev.some((y) => y._id === x._id)),
            ],
      );
      setTotal(data.total);
      setPage(p);
    } catch (e) {
      toast.error(errorText(e, "Không tải được góp ý"));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tải trang đầu khi mở
    void load(1);
  }, [load]);

  const submit = async () => {
    const text = content.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const { data } = await API.post<Feedback>("/feedback", {
        content: text,
        category,
      });
      setItems((prev) => [data, ...prev]);
      setTotal((t) => t + 1);
      setContent("");
      toast.success("Cảm ơn bạn đã góp ý!");
    } catch (e) {
      toast.error(errorText(e, "Gửi góp ý thất bại"));
    } finally {
      setSending(false);
    }
  };

  const toggleLike = async (f: Feedback) => {
    // cập nhật ngay cho mượt, sai thì trả lại
    const flip = (x: Feedback): Feedback =>
      x._id === f._id
        ? {
            ...x,
            likedByMe: !x.likedByMe,
            likeCount: x.likeCount + (x.likedByMe ? -1 : 1),
          }
        : x;
    setItems((prev) => prev.map(flip));
    try {
      const { data } = await API.post<Feedback>(`/feedback/${f._id}/like`);
      setItems((prev) => prev.map((x) => (x._id === data._id ? data : x)));
    } catch (e) {
      setItems((prev) => prev.map((x) => (x._id === f._id ? f : x)));
      toast.error(errorText(e, "Không thực hiện được"));
    }
  };

  const remove = async (f: Feedback) => {
    const ok = await confirmDialog({
      title: "Xoá góp ý này?",
      message: "Góp ý sẽ bị xoá vĩnh viễn.",
      confirmText: "Xoá",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await API.delete(`/feedback/${f._id}`);
      setItems((prev) => prev.filter((x) => x._id !== f._id));
      setTotal((t) => Math.max(0, t - 1));
    } catch (e) {
      toast.error(errorText(e, "Xoá thất bại"));
    }
  };

  const left = MAX_LEN - content.length;

  return (
    <div className="mx-auto w-full max-w-2xl px-3 py-5 sm:px-6 sm:py-10">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
        Hộp góp ý
      </h1>
      <p className="mt-1 text-sm text-fg-muted">
        Bạn muốn thêm trò chơi nào, gặp lỗi gì, hay có ý tưởng hay? Viết vào
        đây, mọi người đều đọc được.
      </p>

      {/* Ô viết góp ý */}
      <div className={`${kit.card} mt-5 p-4`}>
        <div className="mb-3 flex flex-wrap gap-2">
          {CATEGORIES.map(({ id, label, icon: Icon, color }) => {
            const on = category === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setCategory(id)}
                aria-pressed={on}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${on ? "bg-surface" : "border-line text-fg-muted hover:bg-surface-2"}`}
                style={on ? { borderColor: color, color } : undefined}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            );
          })}
        </div>
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value.slice(0, MAX_LEN))}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              void submit();
            }
          }}
          rows={4}
          maxLength={MAX_LEN}
          placeholder="Viết góp ý của bạn…"
          aria-label="Nội dung góp ý"
          className="w-full resize-y rounded-xl border border-line bg-surface px-3.5 py-3 text-[15px] text-fg outline-none transition placeholder:text-fg-subtle focus:border-primary focus:ring-4 focus:ring-primary/15"
        />
        <div className="mt-3 flex items-center justify-between gap-3">
          <span
            className={`text-xs ${left < 50 ? "text-danger" : "text-fg-muted"}`}
          >
            {left} ký tự còn lại
          </span>
          <button
            type="button"
            onClick={() => void submit()}
            disabled={!content.trim() || sending}
            className={`${kit.btnPrimary} py-2.5`}
          >
            {sending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            Gửi góp ý
          </button>
        </div>
      </div>

      {/* Danh sách */}
      <div className="mt-6 mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-fg-muted">Góp ý mới nhất</h2>
        <span className="text-xs text-fg-muted">{total} góp ý</span>
      </div>

      <ul className="space-y-3">
        {items.map((f) => {
          const c = catOf(f.category);
          return (
            <li key={f._id} className={`${kit.card} p-4`}>
              <div className="flex items-start gap-3">
                <UserAvatar
                  name={f.author.name}
                  src={f.author.avatar}
                  size={36}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate text-sm font-semibold text-fg">
                      {f.author.name}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-semibold"
                      style={{ color: c.color }}
                    >
                      <c.icon className="h-3 w-3" /> {c.label}
                    </span>
                    <span className="text-xs text-fg-muted">
                      {relativeTimeVi(f.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-wrap break-words text-sm text-fg">
                    {f.content}
                  </p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void toggleLike(f)}
                      aria-pressed={f.likedByMe}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold transition ${f.likedByMe ? "bg-danger-soft text-danger" : "text-fg-muted hover:bg-surface-2"}`}
                    >
                      <Heart
                        className={`h-3.5 w-3.5 ${f.likedByMe ? "fill-current" : ""}`}
                      />{" "}
                      Đồng ý{f.likeCount > 0 ? ` · ${f.likeCount}` : ""}
                    </button>
                    {f.mine && (
                      <button
                        type="button"
                        onClick={() => void remove(f)}
                        className="ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs text-fg-muted transition hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xoá
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {loading && (
        <div className="flex justify-center py-6 text-fg-muted">
          <Loader2 className="h-5 w-5 animate-spin" />
        </div>
      )}
      {!loading && items.length === 0 && (
        <p className="py-8 text-center text-sm text-fg-muted">
          Chưa có góp ý nào. Hãy là người đầu tiên!
        </p>
      )}
      {!loading && items.length < total && (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => void load(page + 1)}
            className={kit.btnGhost}
          >
            Xem thêm
          </button>
        </div>
      )}
    </div>
  );
}

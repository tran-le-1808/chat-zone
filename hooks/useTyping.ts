"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { socket } from "@/lib/socket";

/** Gửi lại "đang nhập" tối đa mỗi 2.5s; ngừng gõ 3.5s thì báo dừng; bên nhận tự xoá sau 6s */
const EMIT_EVERY_MS = 2500;
const IDLE_STOP_MS = 3500;
const EXPIRE_MS = 6000;

type TypingEvent = {
  conversationId: string;
  userId: string;
  name: string;
  isTyping: boolean;
};

/**
 * "Đang nhập…" cho một hội thoại.
 * - notifyTyping(): gọi mỗi khi ô nhập thay đổi.
 * - stopTyping(): gọi khi gửi tin / xoá hết chữ.
 * - typingNames: tên những người khác đang nhập.
 */
export function useTyping(conversationId: string | null | undefined, enabled: boolean) {
  const [typing, setTyping] = useState<Record<string, { name: string; at: number }>>({});
  const lastEmitRef = useRef(0);
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeConvRef = useRef<string | null>(null);

  const emit = useCallback((convId: string, isTyping: boolean) => {
    if (!socket.connected) return;
    socket.emit("typing", { conversationId: convId, isTyping });
  }, []);

  const stopTyping = useCallback(() => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = null;
    const convId = activeConvRef.current;
    if (convId && lastEmitRef.current) emit(convId, false);
    lastEmitRef.current = 0;
  }, [emit]);

  const notifyTyping = useCallback(() => {
    if (!enabled || !conversationId) return;
    activeConvRef.current = conversationId;
    const now = Date.now();
    if (now - lastEmitRef.current > EMIT_EVERY_MS) {
      lastEmitRef.current = now;
      emit(conversationId, true);
    }
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    idleTimerRef.current = setTimeout(stopTyping, IDLE_STOP_MS);
  }, [enabled, conversationId, emit, stopTyping]);

  // đổi hội thoại: báo dừng ở hội thoại cũ, xoá danh sách
  useEffect(() => {
    setTyping({});
    return () => stopTyping();
  }, [conversationId, stopTyping]);

  useEffect(() => {
    if (!enabled || !conversationId) return;
    const onTyping = (e: TypingEvent) => {
      if (e.conversationId !== conversationId) return;
      setTyping((prev) => {
        const next = { ...prev };
        if (e.isTyping) next[e.userId] = { name: e.name, at: Date.now() };
        else delete next[e.userId];
        return next;
      });
    };
    // người kia gửi tin xong thì chắc chắn không còn "đang nhập"
    const onNewMessage = (m: { conversationId?: string; senderId?: string }) => {
      if (m.conversationId !== conversationId || !m.senderId) return;
      setTyping((prev) => {
        if (!prev[m.senderId!]) return prev;
        const next = { ...prev };
        delete next[m.senderId!];
        return next;
      });
    };
    socket.on("typing", onTyping);
    socket.on("newMessage", onNewMessage);
    const sweep = setInterval(() => {
      setTyping((prev) => {
        const now = Date.now();
        const keys = Object.keys(prev).filter((k) => now - prev[k].at < EXPIRE_MS);
        if (keys.length === Object.keys(prev).length) return prev;
        return Object.fromEntries(keys.map((k) => [k, prev[k]]));
      });
    }, 1500);
    return () => {
      socket.off("typing", onTyping);
      socket.off("newMessage", onNewMessage);
      clearInterval(sweep);
    };
  }, [enabled, conversationId]);

  const typingNames = Object.values(typing).map((t) => t.name);
  return { typingNames, notifyTyping, stopTyping };
}

/** "Đang nhập…" / "Lan đang nhập…" / "Lan, Minh đang nhập…" / "3 người đang nhập…" */
export function typingLabel(names: string[], isGroup: boolean) {
  if (!names.length) return "";
  if (!isGroup) return "Đang nhập…";
  const first = (n: string) => n.trim().split(/\s+/).pop() || n;
  if (names.length === 1) return `${first(names[0])} đang nhập…`;
  if (names.length === 2) return `${first(names[0])}, ${first(names[1])} đang nhập…`;
  return `${names.length} người đang nhập…`;
}

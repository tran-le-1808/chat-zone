"use client";

/** Đồng bộ trạng thái ván từ server cho game nhóm: P:state, P:fx, đồng hồ theo giờ server */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";
import { socket } from "@/lib/socket";
import { monoEmit } from "@/lib/monopolySocket";
import { useRoom } from "../../monopoly/_context/RoomContext";
import { partySound } from "./sound";
import type { PartyStateMsg } from "./types";

/** Trạng thái ván của mình (view riêng) + độ lệch giờ server */
export function usePartyState<V>() {
  const { prefix, initialSnapshot } = useRoom();
  const [state, setState] = useState<{ view: V | null; offset: number }>(() => {
    const s = initialSnapshot as PartyStateMsg<V> | null;
    return { view: s?.view ?? null, offset: s ? s.serverNow - Date.now() : 0 };
  });

  const apply = useCallback((s: PartyStateMsg<V> | null) => {
    if (!s) return;
    setState({ view: s.view, offset: s.serverNow - Date.now() });
  }, []);

  useEffect(() => {
    const onState = (s: PartyStateMsg<V>) => apply(s);
    socket.on(`${prefix}:state`, onState);
    let stopped = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    // mạng chậm / vừa kết nối lại: chưa lấy được trạng thái thì thử lại, không để kẹt ở "Đang vào bàn…"
    const sync = async (left = 5) => {
      clearTimeout(retry);
      const r = await monoEmit<PartyStateMsg<V> | null>(`${prefix}:sync`);
      if (stopped) return;
      if (r.ok && r.data) apply(r.data);
      else if (left > 0) retry = setTimeout(() => void sync(left - 1), 1500);
    };
    void sync();
    const onReconnect = () => {
      clearTimeout(retry);
      retry = setTimeout(() => void sync(), 800);
    };
    socket.on("connect", onReconnect);
    return () => {
      stopped = true;
      clearTimeout(retry);
      socket.off(`${prefix}:state`, onState);
      socket.off("connect", onReconnect);
    };
  }, [prefix, apply]);

  return state;
}

/** Nhận hiệu ứng tức thời (vd. người cầm bom đang gõ) */
export function usePartyFx<D>(handler: (from: string, data: D) => void) {
  const { prefix } = useRoom();
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const on = (f: { from: string; data: D }) => ref.current(f.from, f.data);
    socket.on(`${prefix}:fx`, on);
    return () => {
      socket.off(`${prefix}:fx`, on);
    };
  }, [prefix]);
}

/** Đồng hồ cục bộ chạy đều (ms) khi `on` */
export function useNow(on: boolean, every = 200) {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!on) return;
    const t0 = setTimeout(() => setNow(Date.now()), 0);
    const t = setInterval(() => setNow(Date.now()), every);
    return () => {
      clearTimeout(t0);
      clearInterval(t);
    };
  }, [on, every]);
  return now;
}

/** Gửi hành động trong ván; lỗi thì hiện thông báo (trừ khi silent) */
export function useAct() {
  const { prefix } = useRoom();
  return useCallback(
    async <T = unknown,>(type: string, payload?: unknown, opts: { silent?: boolean } = {}) => {
      const r = await monoEmit<T>(`${prefix}:act`, { type, payload });
      if (!r.ok && r.error && !opts.silent) toast.error(r.error);
      return r;
    },
    [prefix],
  );
}

/** Bật / tắt âm thanh (dùng chung mọi game nhóm) */
export function useMuted() {
  return useSyncExternalStore(partySound.subscribe, partySound.getMuted, () => false);
}

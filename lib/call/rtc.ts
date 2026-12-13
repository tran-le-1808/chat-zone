/**
 * LÕI CUỘC GỌI WEBRTC (không phụ thuộc React): mỗi người trong cuộc gọi nối thẳng với mọi người (mesh).
 * Dùng mẫu "perfect negotiation" (https://w3c.github.io/webrtc-pc/#perfect-negotiation-example):
 * hai bên cùng gửi offer cũng không kẹt; bên "lịch sự" nhường. Hỗ trợ bật / tắt mic, camera,
 * đổi camera trước / sau, chia sẻ màn hình và đo âm lượng để biết ai đang nói.
 */

export type Signal = { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit | null };

export interface PeerView {
  userId: string;
  stream: MediaStream | null;
  state: RTCPeerConnectionState | "new";
  level: number;
}

interface Peer {
  pc: RTCPeerConnection;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  stream: MediaStream | null;
  analyser: AnalyserNode | null;
}

export interface EngineOptions {
  myId: string;
  iceServers: RTCIceServer[];
  sendSignal: (to: string, data: Signal) => void;
  onChange: () => void;
}

export class CallEngine {
  local: MediaStream | null = null;
  /** camera đang dùng khi chia sẻ màn hình (để quay lại) */
  private camTrack: MediaStreamTrack | null = null;
  private screenTrack: MediaStreamTrack | null = null;
  peers = new Map<string, Peer>();
  facing: "user" | "environment" = "user";
  private audioCtx: AudioContext | null = null;
  private localAnalyser: AnalyserNode | null = null;
  private closed = false;

  constructor(private o: EngineOptions) {}

  get sharing() {
    return !!this.screenTrack;
  }

  /** máy chủ ICE (STUN / TURN) — có thể đặt sau khi máy chủ trả lời */
  setIceServers(list: RTCIceServer[]) {
    this.o.iceServers = list;
  }

  /**
   * Xin quyền mic (và camera nếu gọi video). Camera lỗi thì vẫn gọi bằng tiếng,
   * trả về lỗi camera để báo cho người dùng (vd. camera đang bị ứng dụng / tab khác dùng).
   */
  async open(video: boolean): Promise<{ camError: unknown }> {
    let camError: unknown = null;
    try {
      this.local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 } } : false });
    } catch (e) {
      if (!video) throw e;
      camError = e;
      this.local = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
    }
    this.camTrack = this.local.getVideoTracks()[0] ?? null;
    this.localAnalyser = this.makeAnalyser(this.local);
    this.o.onChange();
    return { camError };
  }

  private ctx() {
    if (!this.audioCtx && typeof window !== "undefined") {
      const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (C) this.audioCtx = new C();
    }
    if (this.audioCtx?.state === "suspended") void this.audioCtx.resume().catch(() => {});
    return this.audioCtx;
  }
  private makeAnalyser(stream: MediaStream) {
    const ctx = this.ctx();
    if (!ctx || !stream.getAudioTracks().length) return null;
    try {
      const src = ctx.createMediaStreamSource(stream);
      const a = ctx.createAnalyser();
      a.fftSize = 512;
      src.connect(a);
      return a;
    } catch {
      return null;
    }
  }
  private levelOf(a: AnalyserNode | null) {
    if (!a) return 0;
    const buf = new Uint8Array(a.fftSize);
    a.getByteTimeDomainData(buf);
    let sum = 0;
    for (const v of buf) sum += ((v - 128) / 128) ** 2;
    return Math.min(1, Math.sqrt(sum / buf.length) * 4);
  }
  myLevel() {
    return this.micOn ? this.levelOf(this.localAnalyser) : 0;
  }

  // ------------------------------------------------------------- kết nối
  /** Tạo kết nối tới một người (người vào sau gọi cho mọi người đang có mặt) */
  connect(userId: string) {
    if (this.closed || this.peers.has(userId)) return this.peers.get(userId);
    const pc = new RTCPeerConnection({ iceServers: this.o.iceServers });
    const peer: Peer = { pc, polite: this.o.myId > userId, makingOffer: false, ignoreOffer: false, stream: null, analyser: null };
    this.peers.set(userId, peer);
    for (const t of this.local?.getTracks() ?? []) pc.addTrack(t, this.local!);
    // gọi thoại vẫn chừa chỗ nhận video (người kia có thể bật camera giữa chừng)
    if (!this.local?.getVideoTracks().length) pc.addTransceiver("video", { direction: "recvonly" });
    pc.onnegotiationneeded = async () => {
      try {
        peer.makingOffer = true;
        await pc.setLocalDescription();
        this.o.sendSignal(userId, { description: pc.localDescription!.toJSON() });
      } catch {
        /* sẽ thử lại ở lần thương lượng sau */
      } finally {
        peer.makingOffer = false;
      }
    };
    pc.onicecandidate = (e) => this.o.sendSignal(userId, { candidate: e.candidate ? e.candidate.toJSON() : null });
    pc.ontrack = (e) => {
      const s = e.streams[0] ?? new MediaStream([e.track]);
      peer.stream = s;
      if (e.track.kind === "audio") peer.analyser = this.makeAnalyser(s);
      e.track.onunmute = () => this.o.onChange();
      this.o.onChange();
    };
    pc.onconnectionstatechange = () => {
      // mất kết nối hẳn: khởi động lại ICE (đổi mạng wifi ↔ 4G)
      if (pc.connectionState === "failed") pc.restartIce();
      this.o.onChange();
    };
    this.o.onChange();
    return peer;
  }

  /** Tín hiệu nhận được từ người khác */
  async onSignal(from: string, data: Signal) {
    const peer = this.peers.get(from) ?? this.connect(from);
    if (!peer) return;
    const { pc } = peer;
    try {
      if (data.description) {
        const offerCollision = data.description.type === "offer" && (peer.makingOffer || pc.signalingState !== "stable");
        peer.ignoreOffer = !peer.polite && offerCollision;
        if (peer.ignoreOffer) return;
        await pc.setRemoteDescription(data.description);
        if (data.description.type === "offer") {
          await pc.setLocalDescription();
          this.o.sendSignal(from, { description: pc.localDescription!.toJSON() });
        }
      } else if (data.candidate !== undefined) {
        try {
          await pc.addIceCandidate(data.candidate ?? undefined);
        } catch (e) {
          if (!peer.ignoreOffer) throw e;
        }
      }
    } catch {
      /* tín hiệu lỗi / lỗi thời: bỏ qua */
    }
  }

  drop(userId: string) {
    const p = this.peers.get(userId);
    if (!p) return;
    p.pc.close();
    this.peers.delete(userId);
    this.o.onChange();
  }

  views(): PeerView[] {
    return [...this.peers.entries()].map(([userId, p]) => ({ userId, stream: p.stream, state: p.pc.connectionState, level: this.levelOf(p.analyser) }));
  }

  // ------------------------------------------------------------- mic / camera / màn hình
  get micOn() {
    return !!this.local?.getAudioTracks().some((t) => t.enabled);
  }
  get camOn() {
    const t = this.local?.getVideoTracks()[0];
    return !!t && t.enabled && t.readyState === "live";
  }
  setMic(on: boolean) {
    this.local?.getAudioTracks().forEach((t) => (t.enabled = on));
    this.o.onChange();
  }

  /** Thêm / thay track video trên mọi kết nối */
  private putVideo(track: MediaStreamTrack | null) {
    for (const p of this.peers.values()) {
      const sender = p.pc.getSenders().find((s) => s.track?.kind === "video") ?? p.pc.getTransceivers().find((t) => t.receiver.track.kind === "video" && (!t.sender.track || t.sender.track.kind === "video"))?.sender;
      if (sender) {
        void sender.replaceTrack(track);
        const tr = p.pc.getTransceivers().find((t) => t.sender === sender);
        if (tr && track && tr.direction === "recvonly") tr.direction = "sendrecv";
      } else if (track && this.local) p.pc.addTrack(track, this.local);
    }
  }

  async setCam(on: boolean) {
    if (!this.local) return;
    if (on) {
      if (!this.camTrack || this.camTrack.readyState !== "live") {
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: this.facing, width: { ideal: 1280 }, height: { ideal: 720 } } });
        const t = s.getVideoTracks()[0];
        this.camTrack = t;
        this.local.getVideoTracks().forEach((x) => this.local!.removeTrack(x));
        this.local.addTrack(t);
        if (!this.screenTrack) this.putVideo(t);
      }
      this.camTrack.enabled = true;
    } else if (this.camTrack) {
      // tắt hẳn camera (đèn camera tắt), người kia thấy ảnh đại diện
      this.camTrack.stop();
      if (!this.screenTrack) this.putVideo(null);
    }
    this.o.onChange();
  }

  /** Đổi camera trước / sau (điện thoại) */
  async flipCamera() {
    if (!this.camOn) return;
    this.facing = this.facing === "user" ? "environment" : "user";
    this.camTrack?.stop();
    this.camTrack = null;
    await this.setCam(true);
  }

  async shareScreen(on: boolean) {
    if (on) {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const t = s.getVideoTracks()[0];
      this.screenTrack = t;
      t.onended = () => void this.shareScreen(false);
      this.putVideo(t);
    } else if (this.screenTrack) {
      this.screenTrack.onended = null;
      this.screenTrack.stop();
      this.screenTrack = null;
      this.putVideo(this.camOn ? this.camTrack : null);
    }
    this.o.onChange();
  }
  /** luồng hiển thị ở ô của mình (màn hình đang chia sẻ hoặc camera) */
  localPreview(): MediaStream | null {
    if (this.screenTrack) return new MediaStream([this.screenTrack]);
    return this.local;
  }

  close() {
    this.closed = true;
    for (const p of this.peers.values()) p.pc.close();
    this.peers.clear();
    this.local?.getTracks().forEach((t) => t.stop());
    this.screenTrack?.stop();
    this.camTrack?.stop();
    this.local = null;
    void this.audioCtx?.close().catch(() => {});
    this.audioCtx = null;
  }
}

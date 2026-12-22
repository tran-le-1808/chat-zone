"use client";

import { AI_BOTS, type AIBot } from "@/lib/aiBots";
import {
  addMessage,
  addPendingMessage,
  deleteMessageRequest,
  editMessageRequest,
  getMessages,
  getPendingForm,
  loadMessagesAround,
  loadMoreMessages,
  messageEdited,
  messageRecalled,
  messageRemoved,
  rememberPendingForm,
  sendMessage,
} from "@/redux/features/chatSlice";

import {
  AIMessage,
  addAIMessage,
  loadMoreAIMessages,
  sendAIMessage,
  aiMessageStart,
  aiMessageChunk,
  aiMessageComplete,
  aiMessageError,
} from "@/redux/features/aiSlice";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import { socket } from "@/lib/socket";
import Image from "next/image";
import { ChangeEvent, useEffect, useMemo, useRef, useState } from "react";
import { Attachment, Message, MessageType } from "@/types/chat";
import { useCall } from "@/components/call/CallProvider";
import ImagePreviewModal from "./ImagePreviewModal";
import MessageMenu, { type MessageMenuState } from "./MessageMenu";
import ChatSearchPanel from "./ChatSearchPanel";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import { toast } from "sonner";
import UserAvatar from "@/components/ui/UserAvatar";
import { clockVi, dayLabelVi } from "@/lib/timeVi";
import {
  ArrowDown,
  ArrowLeft,
  Bot,
  ImageIcon,
  CircleAlert,
  CornerUpLeft,
  MoreHorizontal,
  Pencil,
  Search,
  Download,
  FileText,
  Info,
  Loader2,
  MessagesSquare,
  Paperclip,
  SendHorizontal,
  Video,
  Phone,
  PhoneMissed,
  X,
} from "lucide-react";
import { mediaUrl } from "@/lib/mediaUrl";
import { typingLabel, useTyping } from "@/hooks/useTyping";

/** Thời hạn chỉnh sửa (phút) — chỉ để ẩn nút; máy chủ mới là nơi kiểm tra (0 = không giới hạn) */
const EDIT_WINDOW_MIN = Number(
  process.env.NEXT_PUBLIC_EDIT_WINDOW_MINUTES ?? 15,
);

/** Tách khỏi thân component để các hàm không "thuần" (đồng hồ, ngẫu nhiên) chỉ chạy trong sự kiện */
const nowMs = () => Date.now();
const newTempId = (prefix = "temp") =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

interface ChatAreaProps {
  messages: AIMessage[] | Message[];
  hasMoreMessages: boolean;
  nextCursor: string | null;
  loadingMoreMessages: boolean;
  isAI: boolean;
  /** bot AI đang trò chuyện (khi isAI) */
  aiBot?: AIBot;
  /** Điện thoại: quay lại danh sách hội thoại */
  onBack?: () => void;
  /** Mở bảng thông tin hội thoại (màn hình nhỏ hơn xl) */
  onOpenInfo?: () => void;
}

export default function ChatArea({
  messages,
  hasMoreMessages,
  nextCursor,
  loadingMoreMessages,
  isAI,
  aiBot = "gemini",
  onBack,
  onOpenInfo,
}: ChatAreaProps) {
  const dispatch = useAppDispatch();
  const bot = AI_BOTS[aiBot];

  // Redux Normal Chat State
  const { selectedConversation, selectedUser, hasNewerMessages } =
    useAppSelector((state) => state.chat);

  // Redux AI State
  const {
    selectedConversation: selectedAiConversation,
    sending: aiSending,
    streaming,
    streamingMessage,
    streamingConversationId,
  } = useAppSelector((state) => state.ai);

  const { user } = useAppSelector((state) => state.auth);
  const { onlineUsers } = useAppSelector((state) => state.users);

  const activeSending = isAI ? aiSending || streaming : false;
  const activeConversationId = isAI
    ? selectedAiConversation?._id
    : selectedConversation?._id;

  const isOnline = onlineUsers.includes(selectedUser?._id || "");

  const [text, setText] = useState("");
  // Trả lời / chỉnh sửa / menu / tìm kiếm / nhảy tới tin
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [editing, setEditing] = useState<Message | null>(null);
  // "Đang nhập…" (chỉ hội thoại người – người)
  const { typingNames, notifyTyping, stopTyping } = useTyping(
    isAI ? null : selectedConversation?._id,
    !isAI,
  );
  const [menu, setMenu] = useState<MessageMenuState | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const call = useCall();
  const [flashId, setFlashId] = useState<string | null>(null);
  const pendingJumpRef = useRef<string | null>(null);
  const longPressRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewImages, setPreviewImages] = useState<string[]>([]);
  const [previewIndex, setPreviewIndex] = useState(0);

  const [images, setImages] = useState<File[]>([]);
  const [videos, setVideos] = useState<File[]>([]);
  const [files, setFiles] = useState<File[]>([]);

  // URL xem trước ảnh: tạo 1 lần cho mỗi ảnh & giải phóng khi đổi (tránh rò bộ nhớ)
  const imagePreviews = useMemo(
    () => images.map((image) => URL.createObjectURL(image)),
    [images],
  );
  useEffect(
    () => () => imagePreviews.forEach((url) => URL.revokeObjectURL(url)),
    [imagePreviews],
  );

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const lastTailRef = useRef<string>("");
  const composerRef = useRef<HTMLInputElement | null>(null);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldKeepScrollPositionRef = useRef(false);

  // SOCKET: Join conversation (User-to-user)
  useEffect(() => {
    if (isAI || !selectedConversation?._id) return;
    socket.emit("joinConversation", selectedConversation._id);
  }, [isAI, selectedConversation?._id]);

  // hội thoại đang mở (đọc trong sự kiện socket mà không phải đăng ký lại)
  const openConvRef = useRef<string | null>(null);
  useEffect(() => {
    openConvRef.current = selectedConversation?._id ?? null;
  });

  useEffect(() => {
    if (isAI) return;

    const handleNewMessage = (message: Message) => {
      // socket đã vào phòng của nhiều hội thoại: chỉ nhận tin của hội thoại đang mở
      if (message.conversationId !== openConvRef.current) return;
      // tin của chính mình đã hiện sẵn khi gửi — trừ nhật ký cuộc gọi do máy chủ tạo
      if (message.senderId === user?._id && message.type !== MessageType.CALL) return;
      dispatch(addMessage(message));
    };

    const handleEdited = (p: {
      messageId: string;
      text: string;
      editedAt: string;
    }) => dispatch(messageEdited(p));
    const handleRecalled = (p: {
      messageId: string;
      recalledAt?: string;
      recalledBy?: string;
    }) => dispatch(messageRecalled(p));
    const handleDeletedForMe = (p: { messageId: string }) =>
      dispatch(messageRemoved(p.messageId));

    socket.on("newMessage", handleNewMessage);
    socket.on("messageEdited", handleEdited);
    socket.on("messageRecalled", handleRecalled);
    socket.on("messageDeletedForMe", handleDeletedForMe);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("messageEdited", handleEdited);
      socket.off("messageRecalled", handleRecalled);
      socket.off("messageDeletedForMe", handleDeletedForMe);
    };
  }, [isAI, dispatch, user?._id]);

  // Đổi hội thoại: bỏ trả lời / chỉnh sửa / tìm kiếm đang dở (đặt lại state ngay trong lúc render)
  const [convKey, setConvKey] = useState(activeConversationId);
  if (convKey !== activeConversationId) {
    setConvKey(activeConversationId);
    setReplyingTo(null);
    setEditing(null);
    setSearchOpen(false);
    setMenu(null);
  }

  // SOCKET: AI Streaming Listeners
  useEffect(() => {
    if (!isAI) return;

    const handleStart = (data: { conversationId: string }) => {
      dispatch(aiMessageStart(data));
    };

    const handleChunk = (data: { conversationId: string; chunk: string }) => {
      dispatch(aiMessageChunk(data));
    };

    const handleComplete = (data: {
      conversationId: string;
      message?: AIMessage;
    }) => {
      dispatch(aiMessageComplete(data));
    };

    const handleError = (data: {
      conversationId?: string;
      message: string;
    }) => {
      dispatch(aiMessageError(data));
      toast.error(data.message || "Trợ lý AI gặp lỗi, thử lại sau nhé");
    };

    socket.on("aiMessageStart", handleStart);
    socket.on("aiMessageChunk", handleChunk);
    socket.on("aiMessageComplete", handleComplete);
    socket.on("aiMessageError", handleError);

    return () => {
      socket.off("aiMessageStart", handleStart);
      socket.off("aiMessageChunk", handleChunk);
      socket.off("aiMessageComplete", handleComplete);
      socket.off("aiMessageError", handleError);
    };
  }, [isAI, dispatch]);

  // SCROLL TO BOTTOM
  useEffect(() => {
    if (!messages.length && !streamingMessage) return;

    if (shouldKeepScrollPositionRef.current) {
      shouldKeepScrollPositionRef.current = false;
      return;
    }

    const last = messages[messages.length - 1] as Message | undefined;
    const key = `${messages.length}|${last?.clientId ?? last?._id ?? ""}`;
    const sameTail = lastTailRef.current === key && !streamingMessage;
    lastTailRef.current = key;
    if (sameTail) return;

    bottomRef.current?.scrollIntoView({
      behavior: "auto",
      block: "end",
    });
  }, [messages, streamingMessage]);

  // LOAD MORE MESSAGES
  const handleLoadMore = async () => {
    const container = messagesContainerRef.current;

    if (
      !container ||
      !activeConversationId ||
      !hasMoreMessages ||
      !nextCursor ||
      loadingMoreMessages
    ) {
      return;
    }

    const previousScrollHeight = container.scrollHeight;
    const previousScrollTop = container.scrollTop;

    shouldKeepScrollPositionRef.current = true;

    if (isAI) {
      await dispatch(
        loadMoreAIMessages({
          conversationId: activeConversationId,
          before: nextCursor,
        }),
      );
    } else {
      await dispatch(
        loadMoreMessages({
          conversationId: activeConversationId,
          before: nextCursor,
        }),
      );
    }

    requestAnimationFrame(() => {
      const newScrollHeight = container.scrollHeight;
      container.scrollTop =
        newScrollHeight - previousScrollHeight + previousScrollTop;
    });
  };

  const handleScroll = () => {
    const container = messagesContainerRef.current;
    if (!container) return;

    const isNearTop = container.scrollTop <= 100;
    if (isNearTop && hasMoreMessages && !loadingMoreMessages) {
      handleLoadMore();
    }
  };

  const onClickImage = (
    message: Message | AIMessage,
    attachment: Attachment,
  ) => {
    const allImages =
      message.attachments
        ?.filter((item: Attachment) => item.type.startsWith("image"))
        .map((item: Attachment) => mediaUrl(item.url)) || [];

    const clickedIndex = allImages.findIndex(
      (img) => img === mediaUrl(attachment.url),
    );

    setPreviewImages(allImages);
    setPreviewIndex(clickedIndex);
    setPreviewOpen(true);
  };

  const handleSelectFiles = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return;

    const selectedFiles = Array.from(e.target.files);
    const imageFiles: File[] = [];
    const videoFiles: File[] = [];
    const normalFiles: File[] = [];

    selectedFiles.forEach((file) => {
      if (file.type.startsWith("image/")) {
        imageFiles.push(file);
      } else if (file.type.startsWith("video/")) {
        videoFiles.push(file);
      } else {
        normalFiles.push(file);
      }
    });

    setImages((prev) => [...prev, ...imageFiles]);
    setVideos((prev) => [...prev, ...videoFiles]);
    setFiles((prev) => [...prev, ...normalFiles]);
  };

  // SEND MESSAGE
  const handleSend = async () => {
    const contentText = text.trim();
    if (!contentText && !images.length && !videos.length && !files.length) {
      return;
    }

    if (!activeConversationId || !user?._id) {
      return;
    }
    if (!isAI) stopTyping();

    //
    // AI CHAT FLOW
    //
    if (isAI) {
      // Clear input form
      setText("");
      setImages([]);
      setVideos([]);
      setFiles([]);

      // Kiểm tra nếu Socket đang kết nối -> Dùng Streaming qua Socket
      if (socket.connected) {
        // 1. Thêm tin nhắn của User vào giao diện UI
        const userTempMsg: AIMessage = {
          _id: newTempId("temp-user"),
          conversationId: activeConversationId,
          senderId: user._id,
          text: contentText,
          attachments: [],
          createdAt: new Date().toISOString(),
        };
        dispatch(addAIMessage(userTempMsg));

        // 2. Bắn event lên Server Socket
        socket.emit("aiMessage", {
          conversationId: activeConversationId,
          content: contentText,
        });
      } else {
        // Fallback: Nếu Socket không kết nối -> Gọi HTTP API
        try {
          await dispatch(
            sendAIMessage({
              conversationId: activeConversationId,
              content: contentText,
            }),
          ).unwrap();
        } catch (error) {
          console.error("AI Send API Error:", error);
        }
      }
      return;
    }

    //
    // NORMAL CHAT FLOW
    //
    // Đang chỉnh sửa một tin: lưu thay đổi thay vì gửi tin mới
    if (editing) {
      const next = text.trim();
      if (!next || next === editing.text) {
        cancelEdit();
        return;
      }
      const target = editing;
      cancelEdit();
      const res = await dispatch(
        editMessageRequest({ messageId: target._id, text: next }),
      );
      if (editMessageRequest.rejected.match(res)) {
        toast.error(res.payload || "Không thể chỉnh sửa tin nhắn");
      }
      return;
    }

    const formData = new FormData();
    formData.append("senderId", user._id);
    formData.append("conversationId", activeConversationId);
    formData.append("text", text);

    if (selectedUser?._id) {
      formData.append("receiverId", selectedUser._id);
    }

    let type: MessageType = MessageType.TEXT;
    const hasMedia = images.length > 0 || videos.length > 0 || files.length > 0;

    if (text.trim() && hasMedia) {
      type = MessageType.MIXED;
    } else if (images.length > 0) {
      type = MessageType.IMAGE;
    } else if (videos.length > 0) {
      type = MessageType.VIDEO;
    } else if (files.length > 0) {
      type = MessageType.FILE;
    }

    formData.append("type", type);
    if (replyingTo) formData.append("replyTo", replyingTo._id);

    [...images, ...videos, ...files].forEach((file) => {
      formData.append("files", file);
    });

    // Đẩy tin lên cuộc hội thoại NGAY (đang gửi), xoá khung soạn để gõ tiếp.
    // Tin tạm được thay bằng tin của máy chủ khi gửi xong, hoặc báo lỗi nhỏ bên phải tin.
    const tempId = newTempId();
    const allFiles = [...images, ...videos, ...files];
    dispatch(
      addPendingMessage({
        _id: tempId,
        clientId: tempId,
        clientStatus: "sending",
        conversationId: activeConversationId,
        senderId: user._id,
        text: contentText,
        type,
        attachments: allFiles.map((file) => ({
          url: URL.createObjectURL(file),
          name: file.name,
          type: file.type,
          size: file.size,
        })),
        seen: false,
        createdAt: new Date().toISOString(),
        replyTo: replyingTo?._id ?? null,
        replyPreview: replyingTo
          ? {
              messageId: replyingTo._id,
              senderId: replyingTo.senderId,
              text: replyingTo.text
                .split("\n")
                .slice(0, 2)
                .join("\n")
                .slice(0, 120),
              type: replyingTo.type,
              attachments: (replyingTo.attachments ?? [])
                .slice(0, 3)
                .map((a) => ({ name: a.name, type: a.type })),
              unavailable: !!replyingTo.recalledAt,
            }
          : null,
      }),
    );
    setReplyingTo(null);
    // clientId = id tạm: gửi lại / gửi lặp không bao giờ tạo tin trùng ở máy chủ
    formData.append("clientId", tempId);
    rememberPendingForm(tempId, formData);
    setText("");
    setImages([]);
    setVideos([]);
    setFiles([]);
    void dispatch(sendMessage({ formData, tempId }));
  };

  /** Gửi lại một tin bị lỗi (dùng lại đúng dữ liệu đã soạn) */
  const handleRetry = (tempId: string) => {
    const formData = getPendingForm(tempId);
    if (!formData) return;
    void dispatch(sendMessage({ formData, tempId }));
  };

  const cancelEdit = () => {
    setEditing(null);
    setText("");
  };

  /** Bắt đầu sửa: nội dung chuyển vào ô soạn (không mở hộp thoại riêng) */
  const startEdit = (m: Message) => {
    setReplyingTo(null);
    setEditing(m);
    setText(m.text);
    setTimeout(() => composerRef.current?.focus(), 0);
  };

  const startReply = (m: Message) => {
    setEditing(null);
    setReplyingTo(m);
    setTimeout(() => composerRef.current?.focus(), 0);
  };

  const copyText = async (m: Message) => {
    try {
      await navigator.clipboard.writeText(m.text);
      toast.success("Đã sao chép");
    } catch {
      toast.error("Không sao chép được");
    }
  };

  const deleteForMe = async (m: Message) => {
    const ok = await confirmDialog({
      title: "Xoá ở phía bạn?",
      message:
        "Chỉ xoá khỏi tài khoản của bạn, người khác trong cuộc trò chuyện vẫn thấy tin nhắn này.",
      confirmText: "Xoá ở phía bạn",
      cancelText: "Huỷ",
      tone: "danger",
    });
    if (!ok) return;
    const res = await dispatch(
      deleteMessageRequest({ messageId: m._id, scope: "me" }),
    );
    if (deleteMessageRequest.rejected.match(res))
      toast.error(res.payload || "Không thể xoá tin nhắn");
  };

  const recall = async (m: Message) => {
    const ok = await confirmDialog({
      title: "Thu hồi tin nhắn?",
      message:
        "Tin nhắn sẽ bị gỡ với mọi người trong cuộc trò chuyện (kể cả ảnh, tệp) và không thể khôi phục.",
      confirmText: "Thu hồi",
      cancelText: "Huỷ",
      tone: "danger",
    });
    if (!ok) return;
    if (editing?._id === m._id) cancelEdit();
    const res = await dispatch(
      deleteMessageRequest({ messageId: m._id, scope: "all" }),
    );
    if (deleteMessageRequest.rejected.match(res))
      toast.error(res.payload || "Không thể thu hồi tin nhắn");
  };

  /** Cuộn tới một tin và nháy sáng ~1,5 giây; chưa nạp thì nạp cửa sổ quanh tin đó */
  const jumpToMessage = async (messageId: string) => {
    setSearchOpen(false);
    const el = messagesContainerRef.current?.querySelector(
      `[data-mid="${messageId}"]`,
    );
    if (el) {
      el.scrollIntoView({ block: "center", behavior: "smooth" });
      setFlashId(messageId);
      setTimeout(() => setFlashId(null), 1500);
      return;
    }
    if (!activeConversationId) return;
    pendingJumpRef.current = messageId;
    const res = await dispatch(
      loadMessagesAround({ conversationId: activeConversationId, messageId }),
    );
    if (loadMessagesAround.rejected.match(res)) {
      pendingJumpRef.current = null;
      toast.error(res.payload || "Không tìm thấy tin nhắn");
    }
  };

  const backToLatest = () => {
    if (activeConversationId) void dispatch(getMessages(activeConversationId));
  };

  // Sau khi nạp cửa sổ quanh một tin: cuộn tới tin đó + nháy sáng
  useEffect(() => {
    const id = pendingJumpRef.current;
    if (!id) return;
    const el = messagesContainerRef.current?.querySelector(
      `[data-mid="${id}"]`,
    );
    if (!el) return;
    pendingJumpRef.current = null;
    el.scrollIntoView({ block: "center" });
    setFlashId(id);
    const t = setTimeout(() => setFlashId(null), 1500);
    return () => clearTimeout(t);
  }, [messages]);

  /** Mở menu hành động: desktop = popover cạnh nút, cảm ứng = bảng từ dưới lên */
  const openMenu = (m: Message, x: number, y: number, sheet: boolean) =>
    setMenu({ messageId: m._id, x, y, sheet });

  const menuMessage = menu
    ? (messages as Message[]).find((m) => m._id === menu.messageId)
    : undefined;
  const editableNow = (m: Message) =>
    m.senderId === user?._id &&
    !m.recalledAt &&
    !m.clientStatus &&
    (m.type === "TEXT" || m.type === "MIXED") &&
    (EDIT_WINDOW_MIN === 0 ||
      nowMs() - new Date(m.createdAt).getTime() <= EDIT_WINDOW_MIN * 60_000);

  /** Ảnh / video trong tin: hiển thị trần (không nền bong bóng), bấm ảnh mở xem lớn */
  const renderMedia = (message: Message, attachment: Attachment, i: number) => {
    const fileUrl = mediaUrl(attachment.url);
    if (attachment.type.startsWith("video")) {
      return (
        <video key={i} controls className="max-h-64 max-w-full rounded-2xl">
          <source src={fileUrl} type={attachment.type} />
        </video>
      );
    }
    return (
      <button
        type="button"
        key={i}
        onClick={() => onClickImage(message, attachment)}
        className="relative h-32 w-32 overflow-hidden rounded-2xl transition hover:opacity-90 sm:h-40 sm:w-40"
      >
        <Image
          src={fileUrl}
          alt={attachment.name || "Hình ảnh"}
          fill
          className="object-cover"
          unoptimized
        />
      </button>
    );
  };

  // Tên hiển thị giống Sidebar: nhóm -> tên nhóm, 1-1 -> tên người đang chat cùng
  const chatPartner = selectedConversation?.isGroup
    ? null
    : selectedConversation?.participants?.find((p) => p._id !== user?._id);
  const chatTitle = selectedConversation?.isGroup
    ? selectedConversation.groupName
    : (chatPartner?.name ?? selectedConversation?.groupName);
  const partnerOnline = chatPartner
    ? onlineUsers.includes(chatPartner._id)
    : isOnline;

  // Tên người gửi trong nhóm
  const senderNames = new Map(
    (selectedConversation?.participants ?? []).map((p) => [p._id, p.name]),
  );

  const hasConversation = isAI
    ? !!selectedAiConversation
    : !!selectedConversation;
  /** Chưa chọn cuộc trò chuyện nào (không phải chế độ AI) */
  const idle = !isAI && !hasConversation;
  const removeAt = <T,>(list: T[], index: number) =>
    list.filter((_, i) => i !== index);

  const typingText = isAI
    ? ""
    : typingLabel(typingNames, !!selectedConversation?.isGroup);
  const statusText = isAI
    ? "Luôn sẵn sàng hỗ trợ"
    : typingText
      ? typingText
    : selectedConversation?.isGroup
      ? `${selectedConversation.participants?.length ?? 0} thành viên`
      : partnerOnline
        ? "Đang hoạt động"
        : "Ngoại tuyến";

  return (
    <div className="flex h-full w-full min-w-0 flex-col bg-chat-bg">
      {/* THANH TIÊU ĐỀ */}
      <div
        className={`flex shrink-0 items-center justify-between gap-2 border-b border-line/70 bg-surface/80 px-2 py-2 backdrop-blur-xl sm:px-4 ${idle ? "md:hidden" : ""}`}
      >
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Quay lại danh sách"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg md:hidden"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}
          {/* Chưa chọn hội thoại: không hiện avatar "?" / tiêu đề giả */}
          {!idle && (
          <>
          {isAI ? (
            <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white ${bot.avatar}`}>
              <Bot className="h-5 w-5" aria-hidden />
            </div>
          ) : (
            <UserAvatar
              name={chatTitle}
              src={
                selectedConversation?.isGroup
                  ? selectedConversation.groupAvatar
                  : chatPartner?.avatar
              }
              size={40}
              online={selectedConversation?.isGroup ? undefined : partnerOnline}
              ringClassName="border-surface"
            />
          )}
          <div className="min-w-0">
            <h2 className="truncate font-semibold leading-tight">
              {isAI
                ? bot.name
                : chatTitle || "Cuộc trò chuyện"}
            </h2>
            <p
              aria-live="polite"
              className={`flex items-center gap-1.5 truncate text-xs ${
                isAI
                  ? "text-ai"
                  : typingText
                    ? "text-primary"
                  : partnerOnline && !selectedConversation?.isGroup
                    ? "text-success"
                    : "text-fg-subtle"
              }`}
            >
              {typingText ? (
                <span className="typing-dots" aria-hidden>
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                (isAI || (partnerOnline && !selectedConversation?.isGroup)) && (
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                )
              )}
              {statusText}
            </p>
          </div>
          </>
          )}
        </div>

        {!isAI && hasConversation && selectedConversation && call && (
          <div className="ml-auto flex shrink-0 items-center">
            <button
              type="button"
              onClick={() => void call.start(selectedConversation._id, "audio", chatTitle || "Cuộc gọi", selectedConversation.isGroup ? selectedConversation.groupAvatar : chatPartner?.avatar)}
              disabled={call.busy}
              aria-label={selectedConversation.isGroup ? "Gọi thoại nhóm" : "Gọi thoại"}
              title={selectedConversation.isGroup ? "Gọi thoại nhóm" : "Gọi thoại"}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <Phone className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => void call.start(selectedConversation._id, "video", chatTitle || "Cuộc gọi", selectedConversation.isGroup ? selectedConversation.groupAvatar : chatPartner?.avatar)}
              disabled={call.busy}
              aria-label={selectedConversation.isGroup ? "Gọi video nhóm" : "Gọi video"}
              title={selectedConversation.isGroup ? "Gọi video nhóm" : "Gọi video"}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg disabled:opacity-40"
            >
              <Video className="h-5 w-5" />
            </button>
          </div>
        )}

        {!isAI && hasConversation && (
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Tìm tin nhắn"
            title="Tìm tin nhắn"
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors hover:bg-surface-2 hover:text-fg ${searchOpen ? "bg-primary-soft text-accent" : "text-fg-muted"}`}
          >
            <Search className="h-5 w-5" />
          </button>
        )}

        {onOpenInfo && hasConversation && (
          <button
            type="button"
            onClick={onOpenInfo}
            aria-label="Thông tin cuộc trò chuyện"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-fg-muted transition-colors hover:bg-surface-2 hover:text-fg xl:hidden"
          >
            <Info className="h-5 w-5" />
          </button>
        )}
      </div>

      {searchOpen && !isAI && activeConversationId && (
        <ChatSearchPanel
          conversationId={activeConversationId}
          senderName={(id) =>
            id === user?._id ? "Bạn" : (senderNames.get(id) ?? "Thành viên")
          }
          onPick={(id) => void jumpToMessage(id)}
          onClose={() => setSearchOpen(false)}
        />
      )}

      {/* DANH SÁCH TIN NHẮN */}
      <div
        ref={messagesContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 py-4 sm:px-6"
      >
        {loadingMoreMessages && (
          <div className="flex items-center justify-center gap-2 py-2 text-sm text-fg-subtle">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải tin nhắn cũ…
          </div>
        )}

        {messages.length === 0 && !streamingMessage && (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-soft text-accent shadow-soft ring-8 ring-primary-soft/40">
              {isAI ? (
                <Bot className="h-7 w-7" aria-hidden />
              ) : (
                <MessagesSquare className="h-7 w-7" aria-hidden />
              )}
            </span>
            <p className="text-lg font-semibold text-fg">
              {isAI
                ? `${bot.name} sẵn sàng trò chuyện`
                : hasConversation
                  ? "Chưa có tin nhắn nào"
                  : "Chọn một cuộc trò chuyện"}
            </p>
            <p className="max-w-xs text-sm text-fg-subtle">
              {isAI
                ? "Hỏi bất cứ điều gì: học tập, công việc hay một câu đố vui."
                : hasConversation
                  ? "Hãy gửi lời chào đầu tiên để bắt đầu nhé!"
                  : "Bắt đầu trò chuyện cùng bạn bè hoặc tạo nhóm mới."}
            </p>
          </div>
        )}

        <div className="space-y-1">
          {messages.map((message, index) => {
            const isMe = message.senderId === user?._id;
            const prev = messages[index - 1];
            const next = messages[index + 1];
            const newDay =
              !prev ||
              new Date(prev.createdAt).toDateString() !==
                new Date(message.createdAt).toDateString();
            const firstOfGroup = newDay || prev?.senderId !== message.senderId;
            const lastOfGroup =
              !next ||
              next.senderId !== message.senderId ||
              new Date(next.createdAt).toDateString() !==
                new Date(message.createdAt).toDateString();
            const showSender =
              !isMe && !isAI && selectedConversation?.isGroup && firstOfGroup;
            const senderName = senderNames.get(message.senderId);

            // nhật ký cuộc gọi: dải nhỏ giữa khung chat + nút gọi lại
            if (message.type === MessageType.CALL)
              return (
                <div key={message._id}>
                  {newDay && (
                    <div className="my-5 flex items-center gap-3 text-xs font-medium text-fg-subtle">
                      <span className="h-px flex-1 bg-line" />
                      <span className="rounded-full border border-line/70 bg-surface px-3 py-1 shadow-soft">{dayLabelVi(message.createdAt)}</span>
                      <span className="h-px flex-1 bg-line" />
                    </div>
                  )}
                  <div data-mid={message._id} className="my-2 flex justify-center">
                    <div className="flex items-center gap-2.5 rounded-2xl border border-line/70 bg-surface px-3 py-2 text-sm shadow-soft">
                      <span className={`flex h-8 w-8 items-center justify-center rounded-full ${message.text.includes("nhỡ") || message.text.includes("từ chối") ? "bg-danger/10 text-danger" : "bg-success/10 text-success"}`} aria-hidden>
                        {message.text.includes("nhỡ") || message.text.includes("từ chối") ? <PhoneMissed className="h-4 w-4" /> : message.text.includes("video") ? <Video className="h-4 w-4" /> : <Phone className="h-4 w-4" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium text-fg">{message.text.replace(/^\S+\s/, "")}</span>
                        <span className="block text-xs text-fg-subtle">
                          {isMe ? "Bạn gọi" : `${senderName ?? "Thành viên"} gọi`} · {new Date(message.createdAt).toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </span>
                      {call && selectedConversation && (
                        <button
                          type="button"
                          disabled={call.busy}
                          onClick={() => void call.start(selectedConversation._id, message.text.includes("video") ? "video" : "audio", chatTitle || "Cuộc gọi", selectedConversation.isGroup ? selectedConversation.groupAvatar : chatPartner?.avatar)}
                          className="ml-1 rounded-xl bg-primary-soft px-2.5 py-1.5 text-xs font-semibold text-accent transition hover:brightness-95 disabled:opacity-40"
                        >
                          Gọi lại
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );

            return (
              <div key={(message as Message).clientId ?? message._id}>
                {newDay && (
                  <div className="my-5 flex items-center gap-3 text-xs font-medium text-fg-subtle">
                    <span className="h-px flex-1 bg-line" />
                    <span className="rounded-full border border-line/70 bg-surface px-3 py-1 shadow-soft">
                      {dayLabelVi(message.createdAt)}
                    </span>
                    <span className="h-px flex-1 bg-line" />
                  </div>
                )}

                <div
                  data-mid={message._id}
                  className={`group flex items-end gap-2 rounded-xl transition-shadow duration-500 ${index === messages.length - 1 ? "animate-fade-up" : ""} ${isMe ? "justify-end" : "justify-start"} ${firstOfGroup ? "mt-3" : ""} ${flashId === message._id ? "bg-primary-soft ring-2 ring-primary/40" : ""}`}
                >
                  {/* Avatar người gửi (tin cuối của cụm) */}
                  {!isMe && (
                    <div className="w-8 shrink-0">
                      {lastOfGroup &&
                        (isAI ? (
                          <div className={`flex h-8 w-8 items-center justify-center rounded-full text-white ${bot.avatar}`}>
                            <Bot className="h-4 w-4" />
                          </div>
                        ) : (
                          <UserAvatar
                            name={senderName || chatTitle}
                            src={
                              selectedConversation?.participants?.find(
                                (p) => p._id === message.senderId,
                              )?.avatar
                            }
                            size={32}
                          />
                        ))}
                    </div>
                  )}

                  <div
                    className={`flex max-w-[80%] flex-col sm:max-w-[70%] ${isMe ? "items-end" : "items-start"}`}
                  >
                    {showSender && senderName && (
                      <span className="mb-1 ml-3 text-xs font-medium text-fg-muted">
                        {senderName}
                      </span>
                    )}
                    {(() => {
                      const m = message as Message;
                      const recalled = !!m.recalledAt;
                      const canAct =
                        !isAI && !m.clientStatus && !m._id.startsWith("temp-");
                      // Tin cũ / tin vừa trả về chưa có bản xem trước: tự dựng từ các tin đã tải
                      const preview =
                        m.replyPreview ??
                        (m.replyTo
                          ? (() => {
                              const o = (messages as Message[]).find(
                                (x) => x._id === m.replyTo,
                              );
                              return o
                                ? {
                                    messageId: o._id,
                                    senderId: o.senderId,
                                    text: o.text,
                                    type: o.type,
                                    attachments: (o.attachments ?? []).map(
                                      (a) => ({ name: a.name, type: a.type }),
                                    ),
                                    unavailable: !!o.recalledAt,
                                  }
                                : null;
                            })()
                          : null);
                      const atts = m.attachments ?? [];
                      const media = atts.filter(
                        (a) =>
                          a.type.startsWith("image") ||
                          a.type.startsWith("video"),
                      );
                      const docs = atts.filter(
                        (a) =>
                          !a.type.startsWith("image") &&
                          !a.type.startsWith("video"),
                      );
                      const hasMedia = media.length > 0;
                      const bubbleClass = `rounded-[20px] px-3.5 py-2 ${
                        isMe
                          ? `bg-brand text-on-primary shadow-brand ${lastOfGroup ? "rounded-br-md" : ""}`
                          : isAI
                            ? `bg-ai-soft text-fg ring-1 ring-ai/15 ${lastOfGroup ? "rounded-bl-md" : ""}`
                            : `bg-surface text-fg shadow-soft ring-1 ring-line/60 ${lastOfGroup ? "rounded-bl-md" : ""}`
                      }`;
                      return (
                        <div
                          className={`flex items-end gap-1.5 ${isMe ? "" : "flex-row-reverse"}`}
                        >
                          {canAct && !recalled && (
                            <div className="mb-1 hidden shrink-0 items-center gap-0.5 opacity-0 transition group-hover:opacity-100 focus-within:opacity-100 sm:flex [@media(hover:none)]:opacity-100">
                              <button
                                type="button"
                                aria-label="Trả lời"
                                title="Trả lời"
                                onClick={() => startReply(m)}
                                className="rounded-full p-1.5 text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
                              >
                                <CornerUpLeft className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                aria-label="Thêm hành động"
                                title="Thêm"
                                onClick={(e) => {
                                  const r =
                                    e.currentTarget.getBoundingClientRect();
                                  openMenu(
                                    m,
                                    isMe ? r.left - 190 : r.right + 4,
                                    r.top - 40,
                                    false,
                                  );
                                }}
                                className="rounded-full p-1.5 text-fg-subtle transition-colors hover:bg-surface-2 hover:text-fg"
                              >
                                <MoreHorizontal className="h-4 w-4" />
                              </button>
                            </div>
                          )}
                          <div
                            onPointerDown={(e) => {
                              // Cảm ứng: nhấn giữ mở bảng hành động từ dưới lên
                              if (
                                !canAct ||
                                recalled ||
                                e.pointerType !== "touch"
                              )
                                return;
                              if (longPressRef.current)
                                clearTimeout(longPressRef.current);
                              longPressRef.current = setTimeout(() => {
                                navigator.vibrate?.(8);
                                openMenu(m, 0, 0, true);
                              }, 450);
                            }}
                            onPointerUp={() =>
                              longPressRef.current &&
                              clearTimeout(longPressRef.current)
                            }
                            onPointerMove={() =>
                              longPressRef.current &&
                              clearTimeout(longPressRef.current)
                            }
                            onPointerCancel={() =>
                              longPressRef.current &&
                              clearTimeout(longPressRef.current)
                            }
                            onContextMenu={(e) => {
                              if (!canAct || recalled) return;
                              e.preventDefault();
                              openMenu(m, e.clientX, e.clientY, false);
                            }}
                            className={`text-[15px] leading-relaxed select-text ${
                              recalled
                                ? "rounded-[20px] border border-dashed border-line bg-transparent px-3.5 py-2 italic text-fg-subtle"
                                : hasMedia
                                  ? `flex flex-col gap-1 ${isMe ? "items-end" : "items-start"}`
                                  : bubbleClass
                            }`}
                          >
                            {recalled ? (
                              <span className="text-sm">
                                {isMe
                                  ? "Bạn đã thu hồi một tin nhắn"
                                  : `${senderName || "Người dùng"} đã thu hồi một tin nhắn`}
                              </span>
                            ) : (
                              <>
                                {/* Ảnh / video: hiển thị trần, không nền bong bóng */}
                                {hasMedia && (
                                  <div
                                    className={`flex flex-wrap gap-1.5 ${isMe ? "justify-end" : "justify-start"}`}
                                  >
                                    {media.map((att, i) =>
                                      renderMedia(message as Message, att, i),
                                    )}
                                  </div>
                                )}
                                {(() => {
                                  const body = (
                                    <>
                                      {preview && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            !preview.unavailable &&
                                            void jumpToMessage(
                                              preview.messageId,
                                            )
                                          }
                                          className={`mb-1.5 block w-full max-w-full rounded-lg border-l-[3px] px-2.5 py-1 text-left text-[13px] ${
                                            isMe
                                              ? "border-white/70 bg-white/15"
                                              : "border-primary bg-black/5 dark:bg-white/5"
                                          } ${preview.unavailable ? "cursor-default italic opacity-80" : "hover:bg-black/10"}`}
                                        >
                                          <span className="block text-[11px] font-semibold opacity-80">
                                            {preview.unavailable
                                              ? "Trả lời"
                                              : preview.senderId === user?._id
                                                ? "Bạn"
                                                : (senderNames.get(
                                                    preview.senderId,
                                                  ) ?? "Tin nhắn")}
                                          </span>
                                          <span className="line-clamp-2 whitespace-pre-wrap break-words opacity-90">
                                            {preview.unavailable
                                              ? "Tin nhắn đã bị thu hồi"
                                              : preview.text ||
                                                (preview.attachments[0]?.type.startsWith(
                                                  "image",
                                                ) ? (
                                                  <>
                                                    <ImageIcon
                                                      aria-hidden
                                                      className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
                                                    />
                                                    Hình ảnh
                                                  </>
                                                ) : preview.attachments.length ? (
                                                  <>
                                                    <Paperclip
                                                      aria-hidden
                                                      className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
                                                    />
                                                    {preview.attachments[0].name}
                                                  </>
                                                ) : (
                                                  ""
                                                ))}
                                          </span>
                                        </button>
                                      )}
                                      {message.text && (
                                        <p className="whitespace-pre-wrap break-words">
                                          {message.text}
                                        </p>
                                      )}
                                      {!!docs.length && (
                                        <div
                                          className={`flex flex-wrap items-center gap-2 ${message.text ? "mt-2" : ""}`}
                                        >
                                          {docs.map((att, i) => (
                                            <a
                                              key={i}
                                              href={mediaUrl(att.url)}
                                              target="_blank"
                                              rel="noreferrer"
                                              className="flex max-w-full items-center gap-2 rounded-xl bg-black/10 px-3 py-2 text-sm transition hover:bg-black/15"
                                            >
                                              <FileText className="h-5 w-5 shrink-0 opacity-80" aria-hidden />
                                              <span className="truncate">
                                                {att.name}
                                              </span>
                                              <Download className="h-4 w-4 shrink-0 opacity-70" />
                                            </a>
                                          ))}
                                        </div>
                                      )}
                                    </>
                                  );
                                  if (!hasMedia) return body;
                                  // Có ảnh: phần chữ / trích dẫn / tệp nằm trong bong bóng riêng bên dưới
                                  return preview ||
                                    message.text ||
                                    docs.length ? (
                                    <div className={bubbleClass}>{body}</div>
                                  ) : null;
                                })()}
                                {m.editedAt && (
                                  <span className="mt-0.5 block text-right text-[11px] opacity-80">
                                    Đã chỉnh sửa
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                          {/* Trạng thái gửi (bên phải tin): đang gửi -> vòng xoay, lỗi -> icon nhỏ, bấm để gửi lại */}
                          {isMe &&
                            (message as Message).clientStatus === "sending" && (
                              <Loader2
                                aria-label="Đang gửi"
                                className="mb-1 h-3.5 w-3.5 shrink-0 animate-spin text-fg-subtle"
                              />
                            )}
                          {isMe &&
                            (message as Message).clientStatus === "failed" && (
                              <button
                                type="button"
                                onClick={() => handleRetry(message._id)}
                                title="Gửi không thành công — bấm để gửi lại"
                                aria-label="Gửi lỗi, bấm để gửi lại"
                                className="mb-0.5 shrink-0 rounded-full p-0.5 text-danger transition hover:bg-danger-soft"
                              >
                                <CircleAlert className="h-4 w-4" />
                              </button>
                            )}
                        </div>
                      );
                    })()}
                    {lastOfGroup && (
                      <span className="mt-1 px-1 text-[11px] text-fg-subtle">
                        {clockVi(message.createdAt)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* AI ĐANG TRẢ LỜI */}
          {isAI && streamingConversationId === activeConversationId && (
            <div className="mt-3 flex items-end gap-2">
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-white ${bot.avatar}`}>
                <Bot className="h-4 w-4" />
              </div>
              <div className="max-w-[80%] rounded-[20px] rounded-bl-md bg-ai-soft px-3.5 py-2 text-[15px] text-fg ring-1 ring-ai/15 sm:max-w-[70%]">
                {streamingMessage ? (
                  <p className="whitespace-pre-wrap break-words">
                    {streamingMessage}
                    <span className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-ai align-middle" />
                  </p>
                ) : (
                  <span
                    role="status"
                    aria-label={`${bot.name} đang trả lời`}
                    className="flex gap-1 py-1.5"
                  >
                    {[0, 150, 300].map((d) => (
                      <span
                        aria-hidden
                        key={d}
                        className="h-2 w-2 animate-bounce rounded-full bg-ai"
                        style={{ animationDelay: `${d}ms` }}
                      />
                    ))}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        <div ref={bottomRef} />
      </div>

      {hasNewerMessages && !isAI && (
        <button
          type="button"
          onClick={backToLatest}
          className="mx-auto -mt-1 mb-1 flex shrink-0 items-center gap-1.5 rounded-full border border-line bg-surface px-4 py-2 text-xs font-semibold text-accent shadow-pop transition duration-200 hover:bg-surface-2 active:scale-95"
        >
          Về tin mới nhất
          <ArrowDown aria-hidden className="h-3.5 w-3.5" />
        </button>
      )}

      {/* ĐANG TRẢ LỜI / ĐANG CHỈNH SỬA */}
      {!isAI && (replyingTo || editing) && (
        <div className="mx-2.5 mt-1 flex shrink-0 animate-fade-up items-center gap-2 rounded-2xl border border-line/70 bg-surface px-3 py-2 text-sm shadow-soft sm:mx-4">
          {editing ? (
            <Pencil className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          ) : (
            <CornerUpLeft className="h-4 w-4 shrink-0 text-accent" aria-hidden />
          )}
          <div className="min-w-0 flex-1 border-l-2 border-primary pl-2">
            <p className="text-xs font-semibold text-accent">
              {editing
                ? "Đang chỉnh sửa tin nhắn"
                : `Đang trả lời ${
                    replyingTo?.senderId === user?._id
                      ? "chính bạn"
                      : (senderNames.get(replyingTo?.senderId ?? "") ?? "")
                  }`}
            </p>
            {replyingTo && (
              <p className="truncate text-fg-muted">
                {replyingTo.text ||
                  (replyingTo.attachments?.[0] ? (
                    <>
                      <Paperclip
                        aria-hidden
                        className="mr-1 inline h-3.5 w-3.5 align-[-2px]"
                      />
                      {replyingTo.attachments[0].name}
                    </>
                  ) : (
                    ""
                  ))}
              </p>
            )}
          </div>
          <button
            type="button"
            aria-label="Huỷ"
            onClick={() => (editing ? cancelEdit() : setReplyingTo(null))}
            className="rounded-full p-1.5 text-fg-muted hover:bg-surface-2"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* TỆP ĐÍNH KÈM CHỜ GỬI */}
      {(!!images.length || !!videos.length || !!files.length) && (
        <div className="mx-2.5 mt-1 shrink-0 animate-fade-up overflow-x-auto rounded-2xl border border-line/70 bg-surface px-3 py-2.5 shadow-soft sm:mx-4">
          <div className="flex w-max gap-2">
            {images.map((image, index) => (
              <div
                key={`i${index}`}
                className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-line"
              >
                <Image
                  width={80}
                  height={80}
                  src={imagePreviews[index]}
                  alt={image.name}
                  className="h-full w-full object-cover"
                  unoptimized
                />
                <button
                  type="button"
                  aria-label={`Bỏ ${image.name}`}
                  onClick={() => setImages((prev) => removeAt(prev, index))}
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white hover:bg-danger-solid"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {videos.map((video, index) => (
              <div
                key={`v${index}`}
                className="flex h-20 max-w-[200px] items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm ring-1 ring-line"
              >
                <Video className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                <span className="truncate">{video.name}</span>
                <button
                  type="button"
                  aria-label={`Bỏ ${video.name}`}
                  onClick={() => setVideos((prev) => removeAt(prev, index))}
                  className="shrink-0 rounded-full p-1 hover:bg-surface-3"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {files.map((file, index) => (
              <div
                key={`f${index}`}
                className="flex h-20 max-w-[200px] items-center gap-2 rounded-xl bg-surface-2 px-3 text-sm ring-1 ring-line"
              >
                <FileText className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                <span className="truncate">{file.name}</span>
                <button
                  type="button"
                  aria-label={`Bỏ ${file.name}`}
                  onClick={() => setFiles((prev) => removeAt(prev, index))}
                  className="shrink-0 rounded-full p-1 hover:bg-surface-3"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Ô NHẬP TIN NHẮN (ẩn khi chưa chọn hội thoại) */}
      <div className={`${idle ? "hidden" : ""} shrink-0 px-2.5 pb-[max(10px,env(safe-area-inset-bottom))] pt-1.5 sm:px-4 sm:pb-4`}>
        <div className="flex items-center gap-2 rounded-2xl border border-line/70 bg-surface p-1.5 shadow-soft transition duration-200 focus-within:border-primary/50 focus-within:ring-4 focus-within:ring-primary/10">
          {!isAI && (
            <label
              className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-fg-muted transition duration-200 hover:bg-surface-2 hover:text-fg active:scale-95 has-focus-visible:outline-2 has-focus-visible:outline-ring"
              title="Đính kèm ảnh, video hoặc tệp"
            >
              <Paperclip aria-hidden className="h-5 w-5" />
              {/* sr-only thay cho hidden: vẫn Tab tới được bằng bàn phím */}
              <input
                type="file"
                multiple
                aria-label="Đính kèm ảnh, video hoặc tệp"
                className="sr-only"
                onChange={handleSelectFiles}
                accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip"
              />
            </label>
          )}

          <input
            value={text}
            disabled={!hasConversation}
            onChange={(e) => {
              setText(e.target.value);
              if (isAI || editing) return;
              if (e.target.value.trim()) notifyTyping();
              else stopTyping();
            }}
            ref={composerRef}
            onKeyDown={(e) => {
              if (!isAI && e.key === "Escape") {
                if (editing) cancelEdit();
                else if (replyingTo) setReplyingTo(null);
                return;
              }
              // ↑ trong ô trống: sửa tin cuối của mình
              if (
                !isAI &&
                e.key === "ArrowUp" &&
                !text &&
                !editing &&
                !e.nativeEvent.isComposing
              ) {
                const mine = [...(messages as Message[])]
                  .reverse()
                  .find((m) => editableNow(m));
                if (mine) {
                  e.preventDefault();
                  startEdit(mine);
                }
                return;
              }
              if (activeSending) return;
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                handleSend();
              }
            }}
            aria-label={isAI ? `Câu hỏi cho ${bot.name}` : "Nội dung tin nhắn"}
            placeholder={
              isAI ? `Hỏi ${bot.name} bất cứ điều gì…` : "Nhập tin nhắn…"
            }
            className="min-w-0 flex-1 bg-transparent px-2 py-2 text-[15px] text-fg outline-none placeholder:text-fg-subtle disabled:opacity-50"
          />

          <button
            type="button"
            disabled={activeSending || !hasConversation}
            onClick={handleSend}
            aria-label="Gửi tin nhắn"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand text-on-primary shadow-brand transition duration-200 hover:brightness-110 active:scale-95 disabled:cursor-not-allowed disabled:bg-none disabled:bg-surface-3 disabled:text-fg-subtle disabled:shadow-none disabled:hover:brightness-100 disabled:active:scale-100"
          >
            {activeSending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <SendHorizontal className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {menu && menuMessage && (
        <MessageMenu
          state={menu}
          canCopy={!!menuMessage.text}
          canEdit={editableNow(menuMessage)}
          canRecall={
            menuMessage.senderId === user?._id && !menuMessage.recalledAt
          }
          onReply={() => startReply(menuMessage)}
          onCopy={() => void copyText(menuMessage)}
          onEdit={() => startEdit(menuMessage)}
          onDeleteForMe={() => void deleteForMe(menuMessage)}
          onRecall={() => void recall(menuMessage)}
          onClose={() => setMenu(null)}
        />
      )}

      {previewOpen && (
        <ImagePreviewModal
          open={previewOpen}
          images={previewImages}
          initialIndex={previewIndex}
          onClose={() => setPreviewOpen(false)}
        />
      )}
    </div>
  );
}

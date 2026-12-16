"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import ChatArea from "./_components/ChatArea";
import RightSidebar from "./_components/RightSidebar";
import Sidebar from "./_components/Sidebar";
import NewChatModal from "./_components/NewChatModal";
import CreateGroupModal from "./_components/CreateGroupModal";

import {
  getConversations,
  getMessages,
  setSelectedConversation,
  setSelectedUser,
  updateConversationFromSocket,
  addConversationFromSocket,
} from "@/redux/features/chatSlice";
import {
  getAIConversations,
  createAIConversation,
  getAIMessages,
  setSelectedAIConversation,
} from "@/redux/features/aiSlice";

import { useAppDispatch, useAppSelector } from "@/redux/hooks";
import useDebounce from "@/hooks/useDebounce";
import { socket } from "@/lib/socket"; // Import instance socket từ lib của bạn
import { Conversation, Message } from "@/types/chat";
import { goToConversation } from "@/lib/chatNav";
import { AI_BOTS, aiBotOfRoute } from "@/lib/aiBots";

/** Số hội thoại mỗi lần nạp (đủ để lấp đầy cột danh sách trên màn hình lớn) */
const CONVERSATIONS_PER_PAGE = 15;

function HomeContent() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();

  const conversationId = searchParams.get("conversationId");
  const aiBot = aiBotOfRoute(conversationId);
  const isAiMode = aiBot !== null;

  // Chat Slice State
  const {
    conversations,
    messages,
    selectedConversation,
    hasMore,
    page: loadedPage,
    loadingConversations,
    hasMoreMessages,
    nextCursor,
    loadingMoreMessages,
  } = useAppSelector((state) => state.chat);

  // AI Slice State
  const {
    messages: aiMessages,
    selectedConversation: selectedAiConversation,
    hasMoreMessages: aiHasMoreMessages,
    nextCursor: aiNextCursor,
    loadingMoreMessages: aiLoadingMoreMessages,
  } = useAppSelector((state) => state.ai);

  const { user } = useAppSelector((state) => state.auth);

  const [search, setSearch] = useState("");
  const [openNewChat, setOpenNewChat] = useState(false);
  const [openCreateGroup, setOpenCreateGroup] = useState(false);
  // Ngăn trượt thông tin hội thoại (màn hình < xl)
  const [infoOpen, setInfoOpen] = useState(false);
  const debouncedSearch = useDebounce(search, 300);
  // Từ khoá hiện tại cho trình nghe socket (không phải đăng ký lại mỗi lần gõ)
  const searchRef = useRef(debouncedSearch);
  useEffect(() => {
    searchRef.current = debouncedSearch;
  }, [debouncedSearch]);

  // 1. WEBSOCKET REALTIME SYNC (Tin nhắn mới & Tạo Group mới)
  useEffect(() => {
    if (!user?._id) return;

    if (!socket.connected) {
      socket.connect();
    }

    // Join room cá nhân để nhận thông báo realtime
    socket.emit("joinUserRoom", user._id);

    // Lắng nghe khi có tin nhắn mới gửi tới
    const handleNewMessage = (message: Message) => {
      dispatch(
        updateConversationFromSocket({
          conversationId: message.conversationId,
          lastMessage:
            message.text ||
            (message.attachments?.length ? "Tệp đính kèm" : ""),
          lastMessageAt: message.createdAt || new Date().toISOString(),
        }),
      );
    };

    // Lắng nghe khi có cuộc trò chuyện/nhóm mới được tạo
    const handleConversationUpdated = (data: {
      conversation?: Conversation;
      conversationId?: string;
    }) => {
      if (data.conversation) {
        dispatch(addConversationFromSocket(data.conversation));
      } else {
        // Nếu backend chỉ trả về ID, nạp lại trang đầu (giữ từ khoá đang tìm)
        dispatch(
          getConversations({
            userId: user._id,
            page: 1,
            limit: CONVERSATIONS_PER_PAGE,
            search: searchRef.current,
          }),
        );
      }
    };

    socket.on("newMessage", handleNewMessage);
    socket.on("conversationUpdated", handleConversationUpdated);
    socket.on("newGroupCreated", handleConversationUpdated);

    return () => {
      socket.off("newMessage", handleNewMessage);
      socket.off("conversationUpdated", handleConversationUpdated);
      socket.off("newGroupCreated", handleConversationUpdated);
    };
  }, [user?._id, dispatch]);

  // 2. LOAD AI CONVERSATIONS OR CREATE FIRST ONE
  // (mỗi bot một hội thoại riêng: đổi bot thì bỏ hội thoại / tin nhắn của bot cũ)
  useEffect(() => {
    if (!aiBot) return;
    let cancelled = false;
    dispatch(setSelectedAIConversation(null));

    const initializeAiChat = async () => {
      const resultAction = await dispatch(getAIConversations(aiBot));
      if (cancelled || !getAIConversations.fulfilled.match(resultAction)) return;
      const conversationsList = resultAction.payload.conversations ?? [];

      if (conversationsList.length === 0) {
        const createAction = await dispatch(
          createAIConversation({ title: AI_BOTS[aiBot].name, provider: aiBot }),
        );
        if (!cancelled && createAIConversation.fulfilled.match(createAction)) {
          dispatch(setSelectedAIConversation(createAction.payload));
        }
      } else {
        dispatch(setSelectedAIConversation(conversationsList[0]));
      }
    };

    void initializeAiChat();
    return () => {
      cancelled = true;
    };
  }, [aiBot, dispatch]);

  // 3. FETCH AI MESSAGES
  useEffect(() => {
    if (selectedAiConversation?._id) {
      dispatch(getAIMessages(selectedAiConversation._id));
    }
  }, [selectedAiConversation?._id, dispatch]);

  // 4. REGULAR USER CONVERSATIONS ROUTE
  useEffect(() => {
    if (!conversationId || isAiMode) return;

    const conversation = conversations.find(
      (item) => item._id === conversationId,
    );

    if (conversation) {
      dispatch(setSelectedConversation(conversation));
    }
  }, [conversationId, conversations, isAiMode, dispatch]);

  // Nạp trang đầu danh sách hội thoại (lần đầu / khi đổi từ khoá tìm)
  useEffect(() => {
    if (!user?._id) return;
    dispatch(
      getConversations({
        userId: user._id,
        page: 1,
        limit: CONVERSATIONS_PER_PAGE,
        search: debouncedSearch,
      }),
    );
  }, [dispatch, user?._id, debouncedSearch]);

  // Tải thêm khi cuộn tới cuối danh sách: trang kế tiếp tính từ trang đã nạp trong store
  const loadMoreConversations = () => {
    if (!user?._id || loadingConversations || !hasMore) return;
    dispatch(
      getConversations({
        userId: user._id,
        page: loadedPage + 1,
        limit: CONVERSATIONS_PER_PAGE,
        search: debouncedSearch,
      }),
    );
  };

  // Auto-select first normal conversation
  useEffect(() => {
    if (!isAiMode && conversations.length > 0 && !selectedConversation) {
      const conversation = conversations.find(
        (item) => item._id === conversationId,
      );

      dispatch(setSelectedConversation(conversation || conversations[0]));
    }
  }, [conversations, selectedConversation, conversationId, isAiMode, dispatch]);

  // Người đang chat cùng (hội thoại 1-1)
  useEffect(() => {
    if (isAiMode || !selectedConversation || !user?._id) return;
    const otherUser = selectedConversation.isGroup
      ? null
      : selectedConversation.participants?.find(
          (participant) => participant._id !== user._id,
        );
    dispatch(setSelectedUser(otherUser ?? null));
  }, [dispatch, selectedConversation, user?._id, isAiMode]);

  // Fetch Normal Chat Messages & Join Socket Room
  // Chỉ chạy khi ID hội thoại đổi (không chạy lại mỗi khi object hội thoại được cập nhật
  // do tải lại danh sách / tin nhắn mới qua socket -> tránh gọi API thừa & phản hồi cũ ghi đè)
  const selectedConversationId = selectedConversation?._id;
  useEffect(() => {
    if (isAiMode || !selectedConversationId || !user?._id) return;

    // Join room conversation cụ thể
    socket.emit("joinConversation", selectedConversationId);

    dispatch(getMessages(selectedConversationId));
  }, [dispatch, selectedConversationId, user?._id, isAiMode]);

  return (
    <>
      <NewChatModal open={openNewChat} onClose={() => setOpenNewChat(false)} />
      <CreateGroupModal
        open={openCreateGroup}
        onClose={() => setOpenCreateGroup(false)}
      />
      {/* Điện thoại: hiện DANH SÁCH hoặc KHUNG CHAT (theo ?conversationId);
          từ md: danh sách + khung chat; xl: thêm cột thông tin */}
      <div className="flex h-full min-h-0 overflow-hidden md:gap-3 md:p-3">
        <div
          className={`${conversationId ? "hidden md:flex" : "flex"} h-full w-full shrink-0 md:w-[320px] md:overflow-hidden md:rounded-2xl md:border md:border-line/70 md:shadow-soft xl:w-[350px]`}
        >
          <Sidebar
            conversations={conversations}
            selectedConversationId={
              aiBot ? AI_BOTS[aiBot].route : selectedConversation?._id
            }
            hasMore={hasMore}
            loadingMore={loadingConversations && conversations.length > 0}
            onSelectConversation={(conversation) => {
              setInfoOpen(false);
              goToConversation(conversation._id);
            }}
            onSearch={(keyword) => {
              setSearch(keyword);
            }}
            onLoadMore={loadMoreConversations}
            onNewChat={() => {
              setOpenNewChat(true);
            }}
            onCreateGroup={() => {
              setOpenCreateGroup(true);
            }}
            onSelectAiChat={(bot) => {
              setInfoOpen(false);
              goToConversation(AI_BOTS[bot].route);
            }}
          />
        </div>

        <div
          className={`${conversationId ? "flex" : "hidden md:flex"} h-full min-w-0 flex-1 md:overflow-hidden md:rounded-2xl md:border md:border-line/70 md:shadow-soft`}
        >
          <ChatArea
            messages={isAiMode ? aiMessages : messages}
            hasMoreMessages={isAiMode ? aiHasMoreMessages : hasMoreMessages}
            nextCursor={isAiMode ? aiNextCursor : nextCursor}
            loadingMoreMessages={
              isAiMode ? aiLoadingMoreMessages : loadingMoreMessages
            }
            isAI={isAiMode}
            aiBot={aiBot ?? undefined}
            onBack={() => {
              setInfoOpen(false);
              goToConversation(null);
            }}
            onOpenInfo={() => setInfoOpen(true)}
          />
        </div>

        <RightSidebar
          messages={isAiMode ? aiMessages : messages}
          isAI={isAiMode}
          aiBot={aiBot ?? undefined}
          open={infoOpen}
          onClose={() => setInfoOpen(false)}
        />
      </div>
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={null}>
      <HomeContent />
    </Suspense>
  );
}

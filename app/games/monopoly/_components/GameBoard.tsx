"use client";

import type { TileData } from "@/types/game.types";
import { confirmDialog } from "@/components/ui/ConfirmDialog";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import dynamic from "next/dynamic";
import TileInfoCard from "./TileInfoCard";
import {
  Box,
  Check,
  LogOut,
  Maximize2,
  MessageCircle,
  Minimize2,
  Square,
} from "lucide-react";
import { hud } from "./ui/hud";
import type { BoardFitMode } from "./board/cameraConfig";
import Board2D from "./Board2D";
// Bàn 3D chỉ tải khi người chơi chọn (không kéo three.js vào lúc chơi 2D)
const Monopoly3DScene = dynamic(() => import("./Board3D"), { ssr: false });
import DiceRoller3D from "./DiceRoller3D";
import RemoteDiceOverlay from "./RemoteDiceOverlay";
import { BuyModal, JailModal } from "./GameModals";
import { useGame } from "../_context/GameContext";
import { useOptionalRoom } from "../_context/RoomContext";
import PlayerCards from "./PlayerCards";
import FestivalModal from "./FestivalModal";
import CardModal from "./CardModal";
import TaxNotification from "./TaxNotification";
import TravelOverlay from "./TravelOverlay";
import SellPropertyModal from "./SellPropertyModal";
import WinnerModal from "./WinnerModal";
import BankruptNotification from "./BankruptNotification";
import GameChat from "./GameChat";
import TurnStatusBar from "./TurnStatusBar";
import RpsModal from "./RpsModal";
import XocDiaModal from "./XocDiaModal";
import QuizModal from "./QuizModal";
import SkillPickModal from "./SkillPickModal";
import TilePickModal from "./TilePickModal";
import { MAX_ROUNDS, standings } from "../_lib/rules";
import { makeEdition } from "../_lib/newspaper";
import RentNotification from "./RentNotification";
import { useIsCompact } from "./ui/useScreen";
import RotateDeviceOverlay from "./ui/RotateDeviceOverlay";
import VoiceControls from "./VoiceControls";

/** Khoảng chừa quanh bàn 2D: tai thỏ / thanh home + thanh công cụ bên trái */
const BOARD_PAD =
  "pt-[max(0.375rem,env(safe-area-inset-top))] pb-[max(0.375rem,env(safe-area-inset-bottom))] pr-[max(0.375rem,env(safe-area-inset-right))] pl-[calc(max(0.375rem,env(safe-area-inset-left))+54px)] md:p-4 md:pl-[88px]";

/** Bộ đệm object ô cho cảnh (WeakMap: ô cũ tự được dọn khi ván đổi) */
const sceneTileCache = new WeakMap<
  TileData,
  { rent: number; out: TileData & { currentRent: number } }
>();

// ---- Chế độ bàn cờ 2D / 3D (nhớ trên máy, mặc định 2D: nhẹ & mát máy) ----
type BoardMode = "2d" | "3d";
const MODE_KEY = "mono-board-mode";
const modeListeners = new Set<() => void>();
function readMode(): BoardMode {
  try {
    return window.localStorage.getItem(MODE_KEY) === "3d" ? "3d" : "2d";
  } catch {
    return "2d";
  }
}
function writeMode(m: BoardMode) {
  try {
    window.localStorage.setItem(MODE_KEY, m);
  } catch {
    /* bỏ qua */
  }
  modeListeners.forEach((l) => l());
}
function subscribeMode(l: () => void) {
  modeListeners.add(l);
  return () => modeListeners.delete(l);
}

export default function GameBoard() {
  const {
    board,
    players,
    currPlayer,
    pawnStates,
    showBuyModal,
    showJailModal,
    currentTile,
    calculateTileRent,
    handleTravelToTile,
    handleRollComplete,
    handleBuyProperty,
    handleSkipBuy,
    handlePayJailBail,
    showSellModal,
    winner,
    handleSellTile,
    handleAutoSellAll,
    isMyTurn,
    turnPhase,
    lastRoll,
  } = useGame();
  // Hết số vòng mà còn nhiều người: bảng xếp hạng theo tiền (phá sản hết thì không cần)
  const finalRanking = winner ? standings(players, board) : undefined;
  // Tờ báo giữa bàn 3D: mỗi lượt lắc một số mới (chỉ soạn lại khi có lượt lắc mới)
  const rollSeq = lastRoll?.seq ?? 0;
  const edition = useMemo(
    () => makeEdition(rollSeq, players, board),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rollSeq],
  );
  const roomCtx = useOptionalRoom();
  const isCompact = useIsCompact();

  const canRoll = isMyTurn && turnPhase === "roll" && !currPlayer.inJail;

  // ---- Props ổn định cho bàn cờ (tránh dựng lại cảnh khi state khác thay đổi) ----
  // Chỉ đổi khi vị trí / nhân vật / phá sản đổi — tiền thay đổi không làm bàn cờ vẽ lại
  const playersKey = players
    .map(
      (p) =>
        `${p.id}:${p.type}:${p.color}:${p.tileIndex}:${p.isBankrupt ? 1 : 0}`,
    )
    .join("|");
  const scenePlayers = useMemo(
    () =>
      players.map((p) => ({
        id: p.id,
        type: p.type,
        color: p.color,
        tileIndex: p.tileIndex,
        isBankrupt: p.isBankrupt,
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [playersKey],
  );
  // Giữ nguyên object của ô không đổi (cùng ô gốc & cùng tiền thuê) -> ô đó không dựng lại
  const sceneTiles = useMemo(
    () =>
      board.map((t) => {
        const rent = calculateTileRent(t);
        const hit = sceneTileCache.get(t);
        if (hit && hit.rent === rent) return hit.out;
        const out = { ...t, currentRent: rent };
        sceneTileCache.set(t, { rent, out });
        return out;
      }),
    // calculateTileRent chỉ phụ thuộc vào board
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [board],
  );
  const travelRef = useRef(handleTravelToTile);
  useEffect(() => {
    travelRef.current = handleTravelToTile;
  });
  const onTileSelect = useCallback(
    (tileId: number) => void travelRef.current(tileId),
    [],
  );
  const [fitMode, setFitMode] = useState<BoardFitMode>("fillWidth");
  const boardMode = useSyncExternalStore(
    subscribeMode,
    readMode,
    () => "2d" as BoardMode,
  );
  const is2D = boardMode === "2d";
  const playerNames = useMemo(
    () => Object.fromEntries(players.map((p) => [p.id, p.name])),
    [players],
  );
  const [infoTileId, setInfoTileId] = useState<number | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);
  const copyCode = () => {
    if (!roomCtx?.code) return;
    void navigator.clipboard?.writeText(roomCtx.code).then(() => {
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 1500);
    });
  };
  const infoTile = infoTileId !== null ? board[infoTileId] : undefined;
  const isTravelSelecting =
    isMyTurn && currPlayer.canTeleport && !currPlayer.inJail;

  const handleLeave = async () => {
    if (!roomCtx) return;
    const inGame = !winner && roomCtx.room?.status === "playing";
    if (
      inGame &&
      !(await confirmDialog({
        title: "Rời phòng giữa ván?",
        message: "Rời phòng lúc này sẽ bị xử thua.",
        confirmText: "Rời phòng",
        cancelText: "Ở lại",
        tone: "danger",
      }))
    )
      return;
    void roomCtx.leaveRoom();
  };

  return (
    <div
      className={`relative h-[100dvh] w-[100dvw] overflow-hidden select-none ${
        is2D
          ? "bg-[radial-gradient(ellipse_at_50%_40%,#f7efdd_0%,#eadbb9_75%,#dfcca3_100%)] text-slate-800"
          : "bg-[#0c0d14] text-white"
      }`}
    >
      {is2D ? (
        <div className={`absolute inset-0 z-0 ${BOARD_PAD}`}>
          <Board2D
            players={scenePlayers}
            tiles={sceneTiles}
            pawnStates={pawnStates}
            isTravelSelecting={isTravelSelecting}
            onTileSelect={onTileSelect}
            onTileInfo={setInfoTileId}
            focusPlayerId={currPlayer.id}
            playerNames={playerNames}
            center={
              <>
                <PlayerCards placement="board" />
                {/* Kết quả xúc xắc / cảnh báo: giữa mép trên vùng giữa bàn */}
                <div className="pointer-events-none absolute left-1/2 top-1.5 z-30 w-max max-w-[42%] -translate-x-1/2 md:top-3">
                  <TurnStatusBar />
                </div>
              </>
            }
          />
        </div>
      ) : (
        <div className="absolute inset-0 z-0">
          <Monopoly3DScene
            players={scenePlayers}
            tiles={sceneTiles}
            pawnStates={pawnStates}
            isTravelSelecting={isTravelSelecting}
            onTileSelect={onTileSelect}
            onTileInfo={setInfoTileId}
            fitMode={fitMode}
            focusPlayerId={currPlayer.id}
            edition={edition}
          />
        </div>
      )}

      {infoTile && (
        <TileInfoCard
          tile={infoTile}
          rent={calculateTileRent(infoTile)}
          ownerName={players.find((p) => p.id === infoTile.ownerId)?.name}
          onClose={() => setInfoTileId(null)}
        />
      )}

      {/* Điện thoại cầm dọc -> nhắc xoay ngang (bàn cờ luôn chơi ngang) */}
      <RotateDeviceOverlay />

      {/* Bàn 3D: thẻ người chơi ở 4 góc màn hình */}
      {!is2D && <PlayerCards />}

      {/* Thanh công cụ dọc bên trái: mã phòng · chat · voice · thu phóng · rời phòng.
          Lớp ngoài phủ kín bàn cờ (không nhận chạm) để khung chat mở ra định vị theo cả màn hình. */}
      <div className="pointer-events-none absolute inset-0 z-40 flex items-center pl-[max(0.375rem,env(safe-area-inset-left))] md:pl-4">
        <nav
          aria-label="Công cụ ván chơi"
          className={`pointer-events-auto flex flex-col items-center gap-1 rounded-2xl p-1 ${hud.panel}`}
        >
          {roomCtx && (
            <button
              type="button"
              onClick={copyCode}
              title="Chạm để sao chép mã phòng"
              aria-label={`Mã phòng ${roomCtx.code}, chạm để sao chép`}
              className="flex h-7 w-10 items-center justify-center rounded-lg font-mono text-[10px] font-bold text-slate-500 transition hover:bg-slate-100 md:w-11"
            >
              {codeCopied ? (
                <Check className="h-4 w-4 text-emerald-600" aria-hidden />
              ) : (
                roomCtx.code
              )}
            </button>
          )}
          {roomCtx && (
            <GameChat
              // Bàn 2D chiếm cả màn hình: chat đóng sẵn để không che cột ô bên phải
              defaultOpen={is2D ? false : undefined}
              fab={({ onClick, unread, open }) => (
                <button
                  type="button"
                  onClick={onClick}
                  aria-label={open ? "Đóng khung chat" : "Mở khung chat"}
                  aria-pressed={open}
                  title="Chat phòng"
                  className={`${hud.btn} ${open ? hud.btnOn : ""}`}
                >
                  <MessageCircle className="h-5 w-5" aria-hidden />
                  {unread > 0 && (
                    <span className={hud.badge}>
                      {unread > 99 ? "99+" : unread}
                    </span>
                  )}
                </button>
              )}
            />
          )}
          <VoiceControls variant="rail" />
          <button
            type="button"
            onClick={() => writeMode(is2D ? "3d" : "2d")}
            aria-label={
              is2D ? "Chuyển sang bàn cờ 3D" : "Chuyển sang bàn cờ 2D"
            }
            title={is2D ? "Bàn 3D" : "Bàn 2D"}
            className={hud.btn}
          >
            {is2D ? (
              <Box className="h-5 w-5" aria-hidden />
            ) : (
              <Square className="h-5 w-5" aria-hidden />
            )}
          </button>
          {!is2D && (
            <button
              type="button"
              onClick={() =>
                setFitMode((m) => (m === "fillWidth" ? "contain" : "fillWidth"))
              }
              aria-label={
                fitMode === "fillWidth"
                  ? "Xem toàn cảnh bàn cờ"
                  : "Phóng to bàn cờ"
              }
              title={fitMode === "fillWidth" ? "Toàn cảnh" : "Phóng to"}
              className={hud.btn}
            >
              {fitMode === "fillWidth" ? (
                <Minimize2 className="h-5 w-5" aria-hidden />
              ) : (
                <Maximize2 className="h-5 w-5" aria-hidden />
              )}
            </button>
          )}
          {roomCtx && (
            <>
              <span aria-hidden className="my-0.5 h-px w-6 bg-slate-200" />
              <button
                type="button"
                onClick={handleLeave}
                aria-label="Rời phòng"
                title="Rời phòng"
                className={`${hud.btn} text-rose-500 hover:bg-rose-50 hover:text-rose-600`}
              >
                <LogOut className="h-5 w-5" aria-hidden />
              </button>
            </>
          )}
        </nav>
      </div>

      {/* Bàn 3D — giữa mép trên: kết quả xúc xắc vừa đổ / cảnh báo chủ phòng mất kết nối */}
      {!is2D && (
        <div className="pointer-events-none absolute left-1/2 top-[max(0.375rem,env(safe-area-inset-top))] z-30 w-max max-w-[50vw] -translate-x-1/2 md:top-4">
          <TurnStatusBar />
        </div>
      )}

      {/* Chế độ Du lịch */}
      <TravelOverlay />

      {/* ===== Modal thao tác: chỉ người đang tới lượt mới thấy ===== */}
      {isMyTurn && showBuyModal && (
        <BuyModal
          currentTile={currentTile}
          currPlayer={currPlayer}
          onBuy={handleBuyProperty}
          onSkip={handleSkipBuy}
          calculateTileRent={calculateTileRent}
        />
      )}

      {isMyTurn && showJailModal && turnPhase === "roll" && (
        <JailModal
          currPlayer={currPlayer}
          onPayBail={handlePayJailBail}
          onRollComplete={handleRollComplete}
        />
      )}

      {isMyTurn && <FestivalModal />}

      {isMyTurn && showSellModal && (
        <SellPropertyModal
          currPlayer={currPlayer}
          board={board}
          onSellTile={handleSellTile}
          onAutoSellAll={handleAutoSellAll}
        />
      )}

      {/* ===== Thông báo: mọi người đều thấy ===== */}
      <CardModal />
      {/* Mini game Oẳn tù tì: mọi người chơi đều thấy & tham gia */}
      <RpsModal />
      {/* Mini game Xóc đĩa chẵn / lẻ */}
      <XocDiaModal />
      <QuizModal />
      {/* Chọn kỹ năng ở lượt 0 / 10 / 20 */}
      <SkillPickModal />
      {/* Chọn ô: phá nhà đối thủ (thẻ) / nâng cấp ở ô Bắt đầu */}
      <TilePickModal />
      <TaxNotification />
      {/* Trả tiền thuê: banner phía trên, không chặn thao tác */}
      <RentNotification />
      <BankruptNotification />

      {/* Người chiến thắng */}
      {winner &&
        (roomCtx ? (
          <WinnerModal
            winner={winner}
            ranking={finalRanking}
            rounds={MAX_ROUNDS}
            canRestart={roomCtx.isHost}
            restartLabel="Về phòng chờ & chơi ván mới"
            onRestart={() => void roomCtx.resetToLobby()}
            onLeave={() => void roomCtx.leaveRoom()}
          />
        ) : (
          <WinnerModal
            winner={winner}
            ranking={finalRanking}
            rounds={MAX_ROUNDS}
          />
        ))}

      {/* Xúc xắc của người khác / bot đang lắc */}
      <RemoteDiceOverlay />

      {/* Bộ Lắc Xúc Xắc: luôn ở giữa bàn cờ (điện thoại thu nhỏ lại để không che ô) */}
      {canRoll && (
        <div
          className={`pointer-events-none absolute inset-0 z-50 flex items-center justify-center ${is2D ? BOARD_PAD : ""}`}
        >
          <div
            className={`pointer-events-auto ${
              isCompact
                ? "w-72 scale-[0.66] [@media(max-height:500px)]:scale-[0.6]"
                : "w-80"
            }`}
          >
            <DiceRoller3D onRollComplete={handleRollComplete} />
          </div>
        </div>
      )}
    </div>
  );
}

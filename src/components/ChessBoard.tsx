import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  getPieceDisplaySymbol,
  normalizePieceRef,
  type BoardPieceInstance,
} from '../engine/chessEngine';
import type {
  AppSettings,
  BoardConfig,
  PieceDef,
  PieceTexture,
  PlayerSide,
} from '../types/chess';
import { ChessPieceArtwork } from './ChessPieceArtwork';

interface ChessBoardProps {
  board: BoardConfig;
  pieces?: Record<number, BoardPieceInstance>;
  setupMap?: Record<number, string>;
  customPieces?: PieceDef[];
  settings?: AppSettings;
  opponentThemeOverride?: {
    boardTexture?: string;
    boardLight?: string;
    boardDark?: string;
  } | null;
  selectedSquare?: number | null;
  legalTargets?: number[];
  captureTargets?: number[];
  powerTargets?: number[];
  premoveTargets?: number[];
  premoveSquares?: { from: number; to: number } | null;
  lastMove?: { from: number; to: number } | null;
  inCheckSquares?: number[];
  viewerSide?: PlayerSide | null;
  flipBoard?: boolean;
  compact?: boolean;
  fullscreen?: boolean;
  isMyTurnHighlight?: boolean;
  gameWon?: boolean;
  goldEffects?: {
    goldLastMove?: boolean;
    captureSparks?: boolean;
    checkPulse?: boolean;
    powerShimmer?: boolean;
    victoryCrownFrame?: boolean;
    boardGoldSheen?: boolean;
    turnAura?: boolean;
    moveTrailCyan?: boolean;
    auroraBorder?: boolean;
    neonLegalDots?: boolean;
  };
  canDragSquare?: (index: number) => boolean;
  onPieceDrop?: (from: number, to: number) => void;
  onBoardContextMenu?: () => void;
  onCellClick?: (index: number) => void;
}

interface DragGhostMeta {
  from: number;
  sizePx: number;
  pieceId?: string;
  symbol: string;
  side: PlayerSide;
  texture: PieceTexture;
  lightColor?: string;
  darkColor?: string;
}

interface BoardSquareProps {
  index: number;
  r: number;
  c: number;
  rows: number;
  isDark: boolean;
  isActive: boolean;
  isBlocked: boolean;
  isSpecial: boolean;
  specialEffect?: string;
  isSelected: boolean;
  isLegal: boolean;
  isCapture: boolean;
  isPower: boolean;
  isPremoveTarget: boolean;
  isPremoveSq: boolean;
  isLast: boolean;
  isCheck: boolean;
  isDragOrigin: boolean;
  draggableHere: boolean;
  effectiveTexture: string;
  lightColor: string;
  darkColor: string;
  fontSizeClamp: string;
  rotation: number;
  goldLastMove: boolean;
  captureSparks: boolean;
  checkPulse: boolean;
  powerShimmer: boolean;
  moveTrailCyan: boolean;
  neonLegalDots: boolean;
  renderPieceId?: string;
  renderSym: string | null;
  renderSide: PlayerSide;
  renderLight?: string;
  renderDark?: string;
  pTex: PieceTexture;
  isShielded: boolean;
  isInvisible: boolean;
  isFrozen: boolean;
  onSquareClick: (index: number) => void;
  onStartDrag: (
    index: number,
    e: React.PointerEvent<HTMLButtonElement>,
    meta: DragGhostMeta
  ) => void;
  registerSquareEl: (index: number, el: HTMLButtonElement | null) => void;
  registerPieceSpan: (index: number, el: HTMLSpanElement | null) => void;
}

const BoardSquare = React.memo<BoardSquareProps>(
  ({
    index,
    r,
    c,
    rows,
    isDark,
    isActive,
    isBlocked,
    isSpecial,
    specialEffect,
    isSelected,
    isLegal,
    isCapture,
    isPower,
    isPremoveTarget,
    isPremoveSq,
    isLast,
    isCheck,
    isDragOrigin,
    draggableHere,
    effectiveTexture,
    lightColor,
    darkColor,
    fontSizeClamp,
    rotation,
    goldLastMove,
    captureSparks,
    checkPulse,
    powerShimmer,
    moveTrailCyan,
    neonLegalDots,
    renderPieceId,
    renderSym,
    renderSide,
    renderLight,
    renderDark,
    pTex,
    isShielded,
    isInvisible,
    isFrozen,
    onSquareClick,
    onStartDrag,
    registerSquareEl,
    registerPieceSpan,
  }) => {
    if (!isActive) {
      return (
        <div
          data-square-idx={index}
          onClick={() => onSquareClick(index)}
          className="min-w-0 min-h-0 bg-transparent cursor-pointer"
          aria-label={`Case ${r + 1}-${c + 1} supprimée`}
        />
      );
    }

    const squareBgStyle =
      effectiveTexture === 'plain' && !isBlocked
        ? { backgroundColor: isDark ? darkColor : lightColor }
        : undefined;

    const pieceTransform = rotation ? `rotate(${-rotation}deg)` : undefined;

    return (
      <button
        ref={(el) => registerSquareEl(index, el)}
        type="button"
        data-square-idx={index}
        onClick={() => onSquareClick(index)}
        onPointerDown={(e) => {
          if (!draggableHere || !renderSym) return;
          if (e.pointerType === 'mouse' && e.button !== 0) return;
          const rect = e.currentTarget.getBoundingClientRect();
          onStartDrag(index, e, {
            from: index,
            sizePx: Math.max(28, Math.min(rect.width, rect.height) * 0.92),
            pieceId: renderPieceId,
            symbol: renderSym,
            side: renderSide,
            texture: pTex,
            lightColor: renderLight,
            darkColor: renderDark,
          });
        }}
        style={{
          ...squareBgStyle,
          fontSize: fontSizeClamp,
          touchAction: draggableHere ? 'none' : undefined,
        }}
        className={`relative min-w-0 min-h-0 flex items-center justify-center p-0 border-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
          isDark ? 'cell-dark' : 'cell-light'
        } ${
          isBlocked
            ? 'cell-blocked cursor-not-allowed'
            : draggableHere
              ? isDragOrigin
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-pointer'
        } ${isSelected ? 'z-10 ring-3 ring-inset ring-amber-300' : ''} ${
          isPremoveSq && !isSelected
            ? 'ring-2 ring-inset ring-cyan-400 bg-cyan-500/25!'
            : isLast && !isSelected
              ? moveTrailCyan
                ? 'ring-2 ring-inset ring-cyan-300 shadow-[inset_0_0_14px_rgba(34,211,238,0.45)]'
                : goldLastMove
                  ? 'ring-2 ring-inset ring-amber-400 shadow-[inset_0_0_12px_rgba(251,191,36,0.45)]'
                  : 'ring-2 ring-inset ring-sky-400/80'
              : ''
        } ${
          isCheck
            ? checkPulse
              ? 'bg-rose-600/80! ring-2 ring-inset ring-amber-300 animate-pulse'
              : 'bg-rose-600/75!'
            : ''
        }`}
        aria-label={`Case ${String.fromCharCode(97 + (c % 26))}${rows - r}`}
      >
        {isSpecial && !isBlocked && (
          <span
            className="absolute top-0.5 right-0.5 text-[9px] leading-none text-amber-400 pointer-events-none"
            title={specialEffect || 'Case spéciale'}
          >
            ✦
          </span>
        )}

        {isLegal && !renderSym && !isCapture && (
          <span
            className={`w-[28%] h-[28%] rounded-full pointer-events-none ${
              neonLegalDots
                ? 'bg-cyan-300/90 ring-2 ring-emerald-300/70 shadow-[0_0_8px_rgba(34,211,238,0.85)]'
                : 'bg-emerald-400/75'
            }`}
          />
        )}
        {isCapture && (
          <span
            className={`absolute inset-[6%] rounded-full border-[3px] pointer-events-none z-10 ${
              captureSparks
                ? 'border-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.75)]'
                : 'border-rose-500/85'
            }`}
          />
        )}
        {isPower && !isCapture && (
          <span
            className={`absolute inset-[8%] rounded-full border-2 border-dashed pointer-events-none z-10 ${
              powerShimmer
                ? 'border-amber-300 shadow-[0_0_10px_rgba(251,191,36,0.65)]'
                : 'border-violet-400/90'
            }`}
          />
        )}
        {isPremoveTarget && !isLegal && !isCapture && (
          <span className="w-[28%] h-[28%] rounded-full bg-cyan-400/70 ring-2 ring-cyan-200/60 pointer-events-none z-10" />
        )}

        {renderSym && (
          <span
            ref={(el) => registerPieceSpan(index, el)}
            className={`piece-tex-${pTex} w-[84%] h-[84%] flex items-center justify-center pointer-events-none select-none z-10 ${
              isDragOrigin ? 'opacity-20' : isInvisible ? 'opacity-45' : ''
            } ${isFrozen ? 'ring-1 ring-cyan-300 rounded-full' : ''}`}
            style={pieceTransform ? { transform: pieceTransform } : undefined}
          >
            <ChessPieceArtwork
              pieceId={renderPieceId}
              symbol={renderSym}
              side={renderSide}
              texture={pTex}
              lightColor={renderLight}
              darkColor={renderDark}
              mode="board"
              className="w-full h-full"
            />
          </span>
        )}

        {isShielded && (
          <span
            className="absolute bottom-0.5 left-0.5 text-[9px] leading-none text-sky-300 pointer-events-none z-20"
            title="Bouclier actif"
          >
            🛡
          </span>
        )}
      </button>
    );
  }
);

function getSquareIdxAtPointDom(clientX: number, clientY: number): number | null {
  if (typeof document === 'undefined') return null;
  const elements = document.elementsFromPoint(clientX, clientY);
  for (const el of elements) {
    if (el instanceof HTMLElement && el.dataset.squareIdx !== undefined) {
      const idx = Number(el.dataset.squareIdx);
      if (Number.isInteger(idx) && idx >= 0) return idx;
    }
  }
  return null;
}

const HOVER_CLASSES = ['ring-2', 'ring-inset', 'ring-sky-300', 'bg-sky-400/20!'] as const;

const ChessBoardInner: React.FC<ChessBoardProps> = ({
  board,
  pieces,
  setupMap,
  customPieces = [],
  settings,
  opponentThemeOverride,
  selectedSquare = null,
  legalTargets = [],
  captureTargets = [],
  powerTargets = [],
  premoveTargets = [],
  premoveSquares = null,
  lastMove = null,
  inCheckSquares = [],
  viewerSide = null,
  flipBoard: flipBoardOverride,
  compact = false,
  fullscreen = false,
  isMyTurnHighlight = false,
  gameWon = false,
  goldEffects,
  canDragSquare,
  onPieceDrop,
  onBoardContextMenu,
  onCellClick,
}) => {
  const customMap = useMemo(() => {
    const map: Record<string, PieceDef> = {};
    for (const p of customPieces) map[p.id] = p;
    return map;
  }, [customPieces]);

  const effectiveTexture =
    opponentThemeOverride?.boardTexture ||
    (board.texture && board.texture !== 'plain'
      ? board.texture
      : settings?.boardTexture || 'plain');

  const lightColor =
    opponentThemeOverride?.boardLight ||
    board.light ||
    settings?.boardLight ||
    '#dce5ef';
  const darkColor =
    opponentThemeOverride?.boardDark ||
    board.dark ||
    settings?.boardDark ||
    '#788ba2';

  const pieceTexture: PieceTexture = settings?.pieceTexture || 'plain';
  const rows = Math.max(2, Math.min(16, board.rows || 8));
  const cols = Math.max(2, Math.min(16, board.cols || 8));
  const rotation = board.rotation || 0;
  const flipBoard = flipBoardOverride ?? (viewerSide === 'black');

  const [dragGhost, setDragGhost] = useState<DragGhostMeta | null>(null);
  const boardElRef = useRef<HTMLDivElement | null>(null);
  const ghostElRef = useRef<HTMLDivElement | null>(null);
  const squareElsRef = useRef<Record<number, HTMLButtonElement | null>>({});
  const pieceSpanRefs = useRef<Record<number, HTMLSpanElement | null>>({});
  const dragPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const pendingPointerRef = useRef<{ x: number; y: number } | null>(null);
  const dragRafRef = useRef<number>(0);
  const hoverSquareRef = useRef<number | null>(null);
  const boardMetricsRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
    rows: number;
    cols: number;
    flipBoard: boolean;
    rotation: number;
  }>({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    rows,
    cols,
    flipBoard,
    rotation,
  });
  const activeAnimRef = useRef<Animation | null>(null);
  const lastMoveUidRef = useRef<string>('');
  const justDraggedMoveKeyRef = useRef<string>('');
  const suppressNextClickRef = useRef(false);

  const selectedSquareRef = useRef(selectedSquare);
  selectedSquareRef.current = selectedSquare;
  const onCellClickRef = useRef(onCellClick);
  onCellClickRef.current = onCellClick;
  const onPieceDropRef = useRef(onPieceDrop);
  onPieceDropRef.current = onPieceDrop;

  const dragSessionRef = useRef<{
    pointerId: number;
    from: number;
    startX: number;
    startY: number;
    moved: boolean;
    meta: DragGhostMeta;
  } | null>(null);

  const registerSquareEl = useCallback((idx: number, el: HTMLButtonElement | null) => {
    squareElsRef.current[idx] = el;
  }, []);

  const registerPieceSpan = useCallback((idx: number, el: HTMLSpanElement | null) => {
    pieceSpanRefs.current[idx] = el;
  }, []);

  const resolveSquareFast = useCallback((clientX: number, clientY: number): number | null => {
    const m = boardMetricsRef.current;
    if (m.rotation === 0 && m.width > 0 && m.height > 0) {
      const rx = (clientX - m.left) / m.width;
      const ry = (clientY - m.top) / m.height;
      if (rx < 0 || rx >= 1 || ry < 0 || ry >= 1) return null;
      const visCol = Math.floor(rx * m.cols);
      const visRow = Math.floor(ry * m.rows);
      const visualPos = visRow * m.cols + visCol;
      return m.flipBoard ? m.rows * m.cols - 1 - visualPos : visualPos;
    }
    return getSquareIdxAtPointDom(clientX, clientY);
  }, []);

  const applyHoverHighlightDom = useCallback((nextHover: number | null) => {
    const prev = hoverSquareRef.current;
    if (prev === nextHover) return;
    if (prev !== null) {
      squareElsRef.current[prev]?.classList.remove(...HOVER_CLASSES);
    }
    const fromSq = dragSessionRef.current?.from ?? null;
    if (nextHover !== null && nextHover !== fromSq) {
      squareElsRef.current[nextHover]?.classList.add(...HOVER_CLASSES);
      hoverSquareRef.current = nextHover;
    } else {
      hoverSquareRef.current = null;
    }
  }, []);

  useEffect(() => {
    const flushDragFrame = () => {
      dragRafRef.current = 0;
      const session = dragSessionRef.current;
      const pt = pendingPointerRef.current;
      if (!session || !pt) return;

      dragPosRef.current = pt;
      const ghost = ghostElRef.current;
      if (ghost) {
        const half = session.meta.sizePx / 2;
        ghost.style.transform = `translate3d(${pt.x - half}px, ${pt.y - half}px, 0) scale(1.1)`;
      }
      const nextHover = resolveSquareFast(pt.x, pt.y);
      applyHoverHighlightDom(nextHover);
    };

    const handlePointerMove = (e: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;

      if (!session.moved) {
        const dist = Math.hypot(e.clientX - session.startX, e.clientY - session.startY);
        if (dist < 4) return;
        session.moved = true;
        dragPosRef.current = { x: e.clientX, y: e.clientY };
        setDragGhost(session.meta);
        if (selectedSquareRef.current !== session.from) {
          onCellClickRef.current?.(session.from);
        }
      }

      pendingPointerRef.current = { x: e.clientX, y: e.clientY };
      if (!dragRafRef.current) {
        dragRafRef.current = requestAnimationFrame(flushDragFrame);
      }
    };

    const finishDrag = (e: PointerEvent, commitDrop: boolean) => {
      const session = dragSessionRef.current;
      if (!session || e.pointerId !== session.pointerId) return;
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
      pendingPointerRef.current = null;
      const wasMoved = session.moved;
      const fromSq = session.from;
      dragSessionRef.current = null;
      applyHoverHighlightDom(null);
      setDragGhost(null);

      if (wasMoved) {
        suppressNextClickRef.current = true;
        window.setTimeout(() => {
          suppressNextClickRef.current = false;
        }, 90);
        if (commitDrop) {
          const targetSq = resolveSquareFast(e.clientX, e.clientY);
          if (targetSq !== null && targetSq !== fromSq) {
            justDraggedMoveKeyRef.current = `${fromSq}->${targetSq}`;
            onPieceDropRef.current?.(fromSq, targetSq);
          }
        }
      }
    };

    const onUp = (e: PointerEvent) => finishDrag(e, true);
    const onCancel = (e: PointerEvent) => finishDrag(e, false);

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
    return () => {
      if (dragRafRef.current) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = 0;
      }
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };
  }, [applyHoverHighlightDom, resolveSquareFast]);

  // Smooth GPU-composited Web Animations API glide (0 extra React renders)
  useLayoutEffect(() => {
    if (!lastMove || lastMove.from === lastMove.to || lastMove.from < 0 || !pieces) {
      return;
    }
    const movedPiece = pieces[lastMove.to];
    if (!movedPiece) return;

    const moveKey = `${lastMove.from}->${lastMove.to}:${movedPiece.uid}`;
    if (lastMoveUidRef.current === moveKey) return;
    lastMoveUidRef.current = moveKey;

    if (justDraggedMoveKeyRef.current === `${lastMove.from}->${lastMove.to}`) {
      justDraggedMoveKeyRef.current = '';
      return;
    }
    justDraggedMoveKeyRef.current = '';

    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const spanEl = pieceSpanRefs.current[lastMove.to];
    const squareEl = squareElsRef.current[lastMove.to];
    if (!spanEl || typeof spanEl.animate !== 'function') return;

    const rFromRaw = Math.floor(lastMove.from / cols);
    const cFromRaw = lastMove.from % cols;
    const rToRaw = Math.floor(lastMove.to / cols);
    const cToRaw = lastMove.to % cols;

    const rFrom = flipBoard ? rows - 1 - rFromRaw : rFromRaw;
    const cFrom = flipBoard ? cols - 1 - cFromRaw : cFromRaw;
    const rTo = flipBoard ? rows - 1 - rToRaw : rToRaw;
    const cTo = flipBoard ? cols - 1 - cToRaw : cToRaw;

    const dxPct = (cFrom - cTo) * 100;
    const dyPct = (rFrom - rTo) * 100;
    const rotPart = rotation ? ` rotate(${-rotation}deg)` : '';

    activeAnimRef.current?.cancel();
    if (squareEl) squareEl.style.zIndex = '30';
    spanEl.style.willChange = 'transform';

    const anim = spanEl.animate(
      [
        { transform: `translate3d(${dxPct}%, ${dyPct}%, 0)${rotPart}` },
        { transform: `translate3d(0%, 0%, 0)${rotPart}` },
      ],
      {
        duration: 190,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'none',
      }
    );
    activeAnimRef.current = anim;

    const clearAnimStyles = () => {
      if (squareEl) squareEl.style.zIndex = '';
      spanEl.style.willChange = '';
      if (activeAnimRef.current === anim) {
        activeAnimRef.current = null;
      }
    };
    anim.onfinish = clearAnimStyles;
    anim.oncancel = clearAnimStyles;

    return () => {
      anim.cancel();
    };
  }, [lastMove?.from, lastMove?.to, pieces, rows, cols, flipBoard, rotation]);

  const maxPx = compact
    ? Math.min(340, Math.max(180, cols * 32))
    : Math.min(680, Math.max(280, cols * 66));

  const legalSet = useMemo(() => new Set(legalTargets), [legalTargets]);
  const captureSet = useMemo(() => new Set(captureTargets), [captureTargets]);
  const powerSet = useMemo(() => new Set(powerTargets), [powerTargets]);
  const premoveTargetSet = useMemo(() => new Set(premoveTargets), [premoveTargets]);
  const checkSet = useMemo(() => new Set(inCheckSquares), [inCheckSquares]);
  const blockedSet = useMemo(() => new Set(board.blocked || []), [board.blocked]);
  const specialSet = useMemo(() => new Set(board.special || []), [board.special]);

  const fontSizeClamp = fullscreen
    ? cols >= 13
      ? 'clamp(14px, 3.2vw, 30px)'
      : cols >= 10
        ? 'clamp(16px, 4.2vw, 36px)'
        : 'clamp(22px, 6.2vw, 52px)'
    : cols >= 13
      ? 'clamp(12px, 2.8vw, 24px)'
      : cols >= 10
        ? 'clamp(14px, 3.8vw, 30px)'
        : 'clamp(18px, 5.4vw, 42px)';

  const aspectRowsOverCols = rows / cols;
  const rotRad = ((((rotation % 360) + 360) % 360) * Math.PI) / 180;
  const cosAbs = Math.abs(Math.cos(rotRad));
  const sinAbs = Math.abs(Math.sin(rotRad));
  const bboxWidthFactor = cosAbs + aspectRowsOverCols * sinAbs;
  const bboxHeightFactor = sinAbs + aspectRowsOverCols * cosAbs;
  const vertOverhangFactor = Math.max(0, (bboxHeightFactor - aspectRowsOverCols) / 2);

  const boardWidthStyle = fullscreen
    ? `min(calc(94vw / ${bboxWidthFactor.toFixed(4)}), calc((100dvh - 245px) / ${bboxHeightFactor.toFixed(4)}))`
    : rotation % 90 !== 0
      ? `min(calc(92vw / ${bboxWidthFactor.toFixed(4)}), calc(${maxPx}px / ${Math.max(bboxWidthFactor, bboxHeightFactor).toFixed(4)}))`
      : `min(94vw, ${maxPx}px)`;

  const rotVertPad =
    vertOverhangFactor > 0.005
      ? `calc((${boardWidthStyle}) * ${vertOverhangFactor.toFixed(4)} + 8px)`
      : fullscreen
        ? '0.1rem'
        : '0.4rem';

  const handleSquareClick = useCallback((i: number) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    onCellClickRef.current?.(i);
  }, []);

  const handleStartDrag = useCallback(
    (index: number, e: React.PointerEvent<HTMLButtonElement>, meta: DragGhostMeta) => {
      const boardEl = boardElRef.current;
      if (boardEl) {
        const bRect = boardEl.getBoundingClientRect();
        boardMetricsRef.current = {
          left: bRect.left + boardEl.clientLeft,
          top: bRect.top + boardEl.clientTop,
          width: boardEl.clientWidth,
          height: boardEl.clientHeight,
          rows,
          cols,
          flipBoard,
          rotation,
        };
      }
      dragSessionRef.current = {
        pointerId: e.pointerId,
        from: index,
        startX: e.clientX,
        startY: e.clientY,
        moved: false,
        meta,
      };
    },
    [rows, cols, flipBoard, rotation]
  );

  const goldLastMove = Boolean(goldEffects?.goldLastMove);
  const captureSparks = Boolean(goldEffects?.captureSparks);
  const checkPulse = Boolean(goldEffects?.checkPulse);
  const powerShimmer = Boolean(goldEffects?.powerShimmer);
  const moveTrailCyan = Boolean(goldEffects?.moveTrailCyan);
  const neonLegalDots = Boolean(goldEffects?.neonLegalDots);

  return (
    <div
      className="w-full flex items-center justify-center overflow-visible"
      style={{
        paddingTop: rotVertPad,
        paddingBottom: rotVertPad,
      }}
    >
      <div
        ref={boardElRef}
        onContextMenu={(e) => {
          if (onBoardContextMenu) {
            e.preventDefault();
            onBoardContextMenu();
          }
        }}
        className={`grid rounded-lg overflow-hidden select-none transition-colors duration-200 board-tex-${effectiveTexture} ${
          gameWon && goldEffects?.victoryCrownFrame
            ? 'border-4 border-amber-400 shadow-[0_0_34px_rgba(251,191,36,0.55)]'
            : isMyTurnHighlight
              ? goldEffects?.turnAura
                ? 'border-2 border-amber-300 shadow-[0_0_30px_rgba(251,191,36,0.38)]'
                : 'border-2 border-emerald-400 shadow-[0_0_26px_rgba(52,211,153,0.28)]'
              : goldEffects?.auroraBorder
                ? 'border-2 border-cyan-400/70 shadow-[0_0_24px_rgba(56,189,248,0.26)]'
                : goldEffects?.boardGoldSheen
                  ? 'border-2 border-amber-500/55 shadow-[0_0_18px_rgba(245,158,11,0.2)]'
                  : 'border-2 border-[#4f6076] shadow-xl'
        }`}
        style={{
          width: boardWidthStyle,
          aspectRatio: `${cols} / ${rows}`,
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
          transform: rotation ? `rotate(${rotation}deg)` : undefined,
          transformOrigin: 'center',
          touchAction: dragGhost ? 'none' : 'manipulation',
        }}
      >
        {Array.from({ length: rows * cols }, (_, visualPos) => {
          const i = flipBoard ? rows * cols - 1 - visualPos : visualPos;
          const r = Math.floor(i / cols);
          const c = i % cols;
          const isDark = (r + c) % 2 === 1;
          const isActive = board.cells?.[i] !== 0;
          const isBlocked = blockedSet.has(i);
          const isSpecial = specialSet.has(i);
          const isSelected = selectedSquare === i;
          const isLegal = legalSet.has(i);
          const isCapture = captureSet.has(i);
          const isPower = powerSet.has(i);
          const isPremoveTarget = premoveTargetSet.has(i);
          const isPremoveSq = Boolean(
            premoveSquares && (premoveSquares.from === i || premoveSquares.to === i)
          );
          const isLast = Boolean(lastMove && (lastMove.from === i || lastMove.to === i));
          const isCheck = checkSet.has(i);
          const isDragOrigin = dragGhost?.from === i;

          let renderPieceId: string | undefined;
          let renderSym: string | null = null;
          let renderSide: PlayerSide = 'white';
          let renderLight: string | undefined;
          let renderDark: string | undefined;
          let isShielded = false;
          let isInvisible = false;
          let isFrozen = false;
          let pTex = pieceTexture;

          const inst = pieces?.[i];
          if (inst) {
            if (inst.invisibleTurns > 0 && viewerSide && inst.side !== viewerSide) {
              renderSym = null;
            } else {
              renderPieceId = inst.pieceId;
              renderSide = inst.side;
              renderSym = getPieceDisplaySymbol(inst.pieceId, inst.side, customMap);
              isShielded = inst.shielded;
              isInvisible = inst.invisibleTurns > 0;
              isFrozen = inst.frozenTurns > 0;
              const def = customMap[inst.pieceId];
              if (def) {
                renderLight = def.light;
                renderDark = def.dark;
                if (pieceTexture === 'plain') {
                  pTex = def.texture || 'plain';
                }
              }
            }
          } else if (setupMap?.[i]) {
            const norm = normalizePieceRef(String(setupMap[i]));
            renderPieceId = norm.pieceId;
            renderSide = norm.side;
            renderSym = getPieceDisplaySymbol(norm.pieceId, renderSide, customMap);
            const def = customMap[norm.pieceId];
            if (def) {
              renderLight = def.light;
              renderDark = def.dark;
              if (pieceTexture === 'plain') {
                pTex = def.texture || 'plain';
              }
            }
          }

          const draggableHere = Boolean(
            renderSym && !isBlocked && onPieceDrop && canDragSquare?.(i)
          );

          return (
            <BoardSquare
              key={i}
              index={i}
              r={r}
              c={c}
              rows={rows}
              isDark={isDark}
              isActive={isActive}
              isBlocked={isBlocked}
              isSpecial={isSpecial}
              specialEffect={board.specialEffect}
              isSelected={isSelected}
              isLegal={isLegal}
              isCapture={isCapture}
              isPower={isPower}
              isPremoveTarget={isPremoveTarget}
              isPremoveSq={isPremoveSq}
              isLast={isLast}
              isCheck={isCheck}
              isDragOrigin={isDragOrigin}
              draggableHere={draggableHere}
              effectiveTexture={effectiveTexture}
              lightColor={lightColor}
              darkColor={darkColor}
              fontSizeClamp={fontSizeClamp}
              rotation={rotation}
              goldLastMove={goldLastMove}
              captureSparks={captureSparks}
              checkPulse={checkPulse}
              powerShimmer={powerShimmer}
              moveTrailCyan={moveTrailCyan}
              neonLegalDots={neonLegalDots}
              renderPieceId={renderPieceId}
              renderSym={renderSym}
              renderSide={renderSide}
              renderLight={renderLight}
              renderDark={renderDark}
              pTex={pTex}
              isShielded={isShielded}
              isInvisible={isInvisible}
              isFrozen={isFrozen}
              onSquareClick={handleSquareClick}
              onStartDrag={handleStartDrag}
              registerSquareEl={registerSquareEl}
              registerPieceSpan={registerPieceSpan}
            />
          );
        })}
      </div>

      {/* Floating GPU-composited drag ghost positioned via rAF without React re-renders */}
      {dragGhost && (
        <div
          ref={ghostElRef}
          className={`fixed left-0 top-0 pointer-events-none z-[90] piece-tex-${dragGhost.texture}`}
          style={{
            width: `${dragGhost.sizePx}px`,
            height: `${dragGhost.sizePx}px`,
            transform: `translate3d(${dragPosRef.current.x - dragGhost.sizePx / 2}px, ${
              dragPosRef.current.y - dragGhost.sizePx / 2
            }px, 0) scale(1.1)`,
            willChange: 'transform',
          }}
        >
          <ChessPieceArtwork
            pieceId={dragGhost.pieceId}
            symbol={dragGhost.symbol}
            side={dragGhost.side}
            texture={dragGhost.texture}
            lightColor={dragGhost.lightColor}
            darkColor={dragGhost.darkColor}
            mode="board"
            className="w-full h-full drop-shadow-[0_10px_18px_rgba(0,0,0,0.65)]"
          />
        </div>
      )}
    </div>
  );
};

export const ChessBoard = React.memo(ChessBoardInner);

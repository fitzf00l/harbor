'use client';

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GripVertical, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ContainerItem } from '@/types/container';
import { ContainerIcon } from './ContainerIcon';

const TILE_W = 104;
const TILE_H = 118;
const GAP = 12;
const BLANK = 140;
const MIN_W = 180;
const MIN_H = 160;
const MAX_W = 2400;
const MAX_H = 2400;
const ROW_GAP = 20;
const COL_GAP = 20;
const ROW_SLOP = 36;
const FRAME_PAD = 24;
const PHONE_WIDTH = 768;

type Point = { x: number; y: number };
type Size = { width?: number; height?: number };
type Frame = { x: number; y: number; width: number; height: number };
type ResizeEdge = 'e' | 's' | 'se';

interface BoardPanel {
  name: string;
  content: React.ReactNode;
  count?: number;
}

interface MinimalBoardProps {
  containers: ContainerItem[];
  hidden: ContainerItem[];
  editing: boolean;
  positions: Record<string, Point>;
  categories: string[];
  panels?: BoardPanel[];
  categorySizes: Record<string, Size>;
  categoryFrames: Record<string, Frame>;
  onPlace: (draggedName: string, category: string, positions: Record<string, Point>, savePositions?: boolean) => void;
  onRemove: (name: string) => void;
  onRestore: (name: string) => void;
  onAddCategory: (name: string) => void;
  onRenameCategory: (from: string, to: string) => void;
  onDeleteCategory: (name: string) => void;
  onCategoryFrames: (frames: Record<string, Frame>, persist?: boolean) => void;
  onAction?: (containerId: string, action: 'start' | 'stop' | 'restart') => void;
  onOpenLogs?: (container: ContainerItem) => void;
  onEditUrl?: (container: ContainerItem) => void;
}

const PANEL_HEIGHT: Record<string, number> = {
  'Coming up': 420,
  Requests: 520,
};

function insertMissingPanels(frames: Record<string, Frame>, panelNames: string[]): Record<string, Frame> {
  const missing = panelNames.filter((name) => !frames[name]);
  if (missing.length === 0) return frames;
  const width = Math.max(960, ...Object.values(frames).map((frame) => frame.x + frame.width), 0);
  let y = 0;
  const next: Record<string, Frame> = {};
  for (const name of missing) {
    const height = PANEL_HEIGHT[name] ?? 420;
    next[name] = clampFrame({ x: 0, y, width, height });
    y += height + ROW_GAP;
  }
  for (const [name, frame] of Object.entries(frames)) {
    next[name] = { ...frame, y: frame.y + y };
  }
  return next;
}

function flowItems(items: ContainerItem[], width: number, startY: number): Record<string, Point> {
  const usable = Math.max(TILE_W, width);
  const out: Record<string, Point> = {};
  let x = 0;
  let y = startY;
  for (const item of items) {
    if (x > 0 && x + TILE_W > usable) {
      x = 0;
      y += TILE_H + GAP;
    }
    out[item.name] = { x, y };
    x += TILE_W + GAP;
  }
  return out;
}

function resolveGroup(items: ContainerItem[], saved: Record<string, Point>, width: number): Record<string, Point> {
  const placed: Record<string, Point> = {};
  const missing: ContainerItem[] = [];
  let bottom = 0;
  for (const item of items) {
    const point = saved[item.name];
    if (point) {
      placed[item.name] = point;
      bottom = Math.max(bottom, point.y + TILE_H);
    } else {
      missing.push(item);
    }
  }
  if (missing.length === 0) return placed;
  const startY = Object.keys(placed).length > 0 ? bottom + GAP : 0;
  return { ...placed, ...flowItems(missing, width, startY) };
}

function clampFrame(frame: Frame): Frame {
  return {
    x: Math.max(0, Math.round(frame.x)),
    y: Math.max(0, Math.round(frame.y)),
    width: Math.max(MIN_W, Math.min(MAX_W, Math.round(frame.width))),
    height: Math.max(MIN_H, Math.min(MAX_H, Math.round(frame.height))),
  };
}

type Placed = Frame & { name: string };

function clusterRows(items: Placed[]): Placed[][] {
  const sorted = [...items].sort((a, b) => a.y - b.y || a.x - b.x || a.name.localeCompare(b.name));
  const rows: Placed[][] = [];
  for (const item of sorted) {
    const row = rows.find((entries) => {
      const top = Math.min(...entries.map((entry) => entry.y));
      return Math.abs(item.y - top) <= 28;
    });
    if (row) row.push(item);
    else rows.push([item]);
  }
  rows.sort((a, b) => Math.min(...a.map((item) => item.y)) - Math.min(...b.map((item) => item.y)));
  for (const row of rows) row.sort((a, b) => a.x - b.x || a.name.localeCompare(b.name));
  return rows;
}

function placedItems(frames: Record<string, Frame>, names: string[]): Placed[] {
  return names
    .filter((name) => frames[name])
    .map((name) => ({ name, ...clampFrame(frames[name]) }));
}

function overlapsX(a: { x: number; width: number }, b: { x: number; width: number }): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x;
}

function packRows(rows: Placed[][], frames: Record<string, Frame>): Record<string, Frame> {
  const next: Record<string, Frame> = { ...frames };
  const placed: Array<Placed & { originX: number }> = [];
  const ordered = [...rows].sort(
    (a, b) => Math.min(...a.map((item) => item.y)) - Math.min(...b.map((item) => item.y))
  );

  for (const row of ordered) {
    if (row.length === 0) continue;
    const originStart = Math.min(...row.map((item) => item.x));
    const column = placed
      .filter((item) => Math.abs(item.originX - originStart) <= COL_GAP)
      .sort((a, b) => b.y - a.y)[0];
    let x = column ? column.x : 0;
    const packed: Array<Placed & { originX: number }> = [];
    for (const item of row) {
      packed.push({ ...item, x, originX: item.x });
      x += item.width + COL_GAP;
    }

    let y = 0;
    for (const item of packed) {
      for (const prev of placed) {
        if (overlapsX(item, prev)) y = Math.max(y, prev.y + prev.height + ROW_GAP);
      }
    }

    for (const item of packed) {
      const frame = clampFrame({ x: item.x, y, width: item.width, height: item.height });
      next[item.name] = frame;
      placed.push({ ...item, ...frame, originX: item.originX });
    }
  }
  return next;
}

function alignFrames(frames: Record<string, Frame>, names: string[]): Record<string, Frame> {
  const items = placedItems(frames, names);
  if (items.length === 0) return frames;
  return packRows(clusterRows(items), frames);
}

function positionsFit(items: ContainerItem[], saved: Record<string, Point>, width: number): boolean {
  const usable = Math.max(TILE_W, width);
  for (const item of items) {
    const point = saved[item.name];
    if (!point) continue;
    if (point.x < 0 || point.x + TILE_W > usable + 1) return false;
  }
  return true;
}

function canvasInnerWidth(frameWidth: number, measured?: number): number {
  if (measured && measured > 0) return measured;
  return Math.max(TILE_W, frameWidth - FRAME_PAD);
}

function categoryContentHeight(items: ContainerItem[], laid: Record<string, Point>): number {
  const bottom = Math.max(0, ...Object.values(laid).map((point) => point.y + TILE_H));
  return Math.max(MIN_H, 56 + bottom + (items.length > 0 ? 20 : 72));
}

function layoutFitsWidth(frames: Record<string, Frame>, names: string[], width: number): boolean {
  return names.every((name) => {
    const frame = frames[name];
    if (!frame) return true;
    return frame.x >= 0 && frame.x + frame.width <= width + 1;
  });
}

function fitFramesToWidth(
  frames: Record<string, Frame>,
  groups: Array<{ name: string; items: ContainerItem[]; panel: boolean }>,
  width: number,
  positions: Record<string, Point>
): Record<string, Frame> {
  const usable = Math.max(TILE_W, Math.round(width));
  const names = groups.map((group) => group.name).filter((name) => frames[name]);
  if (names.length === 0) return frames;

  const byName = new Map(groups.map((group) => [group.name, group]));
  const ordered = clusterRows(
    names.map((name) => ({ name, ...frames[name] }))
  ).flat();
  const next: Record<string, Frame> = { ...frames };

  if (usable < PHONE_WIDTH) {
    let y = 0;
    for (const item of ordered) {
      const group = byName.get(item.name);
      let height = Math.max(item.height, group?.panel ? 320 : MIN_H);
      if (group && !group.panel) {
        const inner = canvasInnerWidth(usable);
        const saved = positionsFit(group.items, positions, inner) ? positions : {};
        const laid = resolveGroup(group.items, saved, inner);
        height = Math.max(height, categoryContentHeight(group.items, laid));
      }
      next[item.name] = { x: 0, y, width: usable, height };
      y += height + ROW_GAP;
    }
    return next;
  }

  if (layoutFitsWidth(frames, names, usable)) return frames;
  let x = 0;
  let y = 0;
  let rowHeight = 0;

  for (const item of ordered) {
    const group = byName.get(item.name);
    const frameWidth = Math.min(item.width, usable);
    if (x > 0 && x + frameWidth > usable) {
      y += rowHeight + ROW_GAP;
      x = 0;
      rowHeight = 0;
    }

    let height = item.height;
    if (group && !group.panel && frameWidth < item.width - 1) {
      const inner = canvasInnerWidth(frameWidth);
      const saved = positionsFit(group.items, positions, inner) ? positions : {};
      const laid = resolveGroup(group.items, saved, inner);
      height = Math.max(item.height, categoryContentHeight(group.items, laid));
    }

    next[item.name] = { x, y, width: frameWidth, height };
    x += frameWidth + COL_GAP;
    rowHeight = Math.max(rowHeight, height);
  }

  return next;
}

function framesMatch(a: Record<string, Frame>, b: Record<string, Frame>): boolean {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const name of names) {
    const left = a[name];
    const right = b[name];
    if (!left || !right) return false;
    if (left.x !== right.x || left.y !== right.y || left.width !== right.width || left.height !== right.height) return false;
  }
  return true;
}

function placeByPointer(
  frames: Record<string, Frame>,
  names: string[],
  dragged: string,
  localX: number,
  localY: number
): Record<string, Frame> {
  const items = placedItems(frames, names);
  const moving = items.find((item) => item.name === dragged);
  if (!moving) return alignFrames(frames, names);

  const others = items.filter((item) => item.name !== dragged);
  const rows = clusterRows(others).map((row) => [...row]);
  const hit = others.find(
    (item) =>
      localX >= item.x &&
      localX <= item.x + item.width &&
      localY >= item.y &&
      localY <= item.y + item.height
  );

  if (!hit) {
    const anchor = others
      .filter(
        (item) =>
          localX >= item.x - ROW_SLOP &&
          localX <= item.x + item.width + ROW_SLOP &&
          localY > item.y + item.height
      )
      .sort((a, b) => b.y + b.height - (a.y + a.height))[0];
    if (anchor) {
      const stacked = { ...moving, x: anchor.x, y: anchor.y + anchor.height + ROW_GAP };
      const insertAt = rows.findIndex((row) => localY < Math.min(...row.map((item) => item.y)));
      if (insertAt < 0) rows.push([stacked]);
      else rows.splice(insertAt, 0, [stacked]);
      return packRows(rows, frames);
    }
  }

  let target = rows.findIndex((row) => {
    const top = Math.min(...row.map((item) => item.y));
    const bottom = Math.max(...row.map((item) => item.y + item.height));
    return localY >= top - ROW_SLOP && localY <= bottom + ROW_SLOP;
  });

  if (target < 0) {
    const insertAt = rows.findIndex((row) => localY < Math.min(...row.map((item) => item.y)));
    const nextRow = [{ ...moving, x: 0 }];
    if (insertAt < 0) rows.push(nextRow);
    else rows.splice(insertAt, 0, nextRow);
    return packRows(rows, frames);
  }

  const row = rows[target];
  let index = row.length;
  for (let i = 0; i < row.length; i += 1) {
    if (localX < row[i].x + row[i].width / 2) {
      index = i;
      break;
    }
  }
  row.splice(index, 0, moving);
  return packRows(rows, frames);
}

export function MinimalBoard({
  containers,
  hidden,
  editing,
  positions,
  categories,
  panels = [],
  categorySizes,
  categoryFrames,
  onPlace,
  onRemove,
  onRestore,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
  onCategoryFrames,
  onAction,
  onOpenLogs,
  onEditUrl,
}: MinimalBoardProps) {
  const [menuName, setMenuName] = useState<string | null>(null);
  const [dragName, setDragName] = useState<string | null>(null);
  const [ghost, setGhost] = useState<{ x: number; y: number; offsetX: number; offsetY: number; width: number } | null>(null);
  const [overCategory, setOverCategory] = useState<string | null>(null);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const [draftFrames, setDraftFrames] = useState<Record<string, Frame> | null>(null);
  const [activeWindow, setActiveWindow] = useState<string | null>(null);
  const [cornerHot, setCornerHot] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<string | null>(null);
  const [newCategory, setNewCategory] = useState('');
  const [adding, setAdding] = useState(false);
  const [boardWidth, setBoardWidth] = useState(0);
  const dragRef = useRef<{
    name: string;
    x: number;
    y: number;
    active: boolean;
    offsetX: number;
    offsetY: number;
    width: number;
  } | null>(null);
  const dragNameRef = useRef<string | null>(null);
  const overCategoryRef = useRef<string | null>(null);
  const ghostRef = useRef<typeof ghost>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const layoutRef = useRef<Record<string, Point>>({});
  const canvasEls = useRef<Record<string, HTMLDivElement | null>>({});
  const sectionEls = useRef<Record<string, HTMLElement | null>>({});
  const boardRef = useRef<HTMLDivElement | null>(null);
  const framesRef = useRef<Record<string, Frame>>(categoryFrames);
  const moveRef = useRef<{
    name: string;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    origin: Frame;
  } | null>(null);
  const resizeRef = useRef<{
    name: string;
    edge: ResizeEdge;
    startX: number;
    startY: number;
    origin: Frame;
  } | null>(null);

  const panelNames = useMemo(() => panels.map((panel) => panel.name), [panels]);
  const panelContent = useMemo(() => Object.fromEntries(panels.map((panel) => [panel.name, panel.content])), [panels]);

  const groups = useMemo(() => {
    const buckets = new Map<string, ContainerItem[]>();
    for (const name of categories) buckets.set(name, []);
    for (const container of containers) {
      const category = container.category || 'Tools & Utilities';
      const list = buckets.get(category) ?? [];
      list.push(container);
      buckets.set(category, list);
    }
    const names = categories.length > 0 ? categories : [...buckets.keys()];
    return [
      ...panels.map((panel) => ({ name: panel.name, items: [] as ContainerItem[], panel: true, count: panel.count ?? 0 })),
      ...names.map((name) => ({ name, items: buckets.get(name) ?? [], panel: false, count: 0 })),
    ];
  }, [containers, categories, panels]);

  const sourceFrames = draftFrames ?? categoryFrames;
  const fittedFrames = useMemo(
    () => (boardWidth > 0 ? fitFramesToWidth(sourceFrames, groups, boardWidth, positions) : sourceFrames),
    [boardWidth, sourceFrames, groups, positions]
  );
  const liveFrames = fittedFrames;
  const framed = Object.keys(liveFrames).length > 0;
  const reflowed = boardWidth > 0 && Object.keys(sourceFrames).length > 0 && !framesMatch(fittedFrames, sourceFrames);

  const resolved = useMemo(() => {
    const next: Record<string, Point> = {};
    for (const group of groups) {
      const frame = liveFrames[group.name];
      const canvas = widths[group.name] || (frame ? canvasInnerWidth(frame.width) : 960);
      const saved = positionsFit(group.items, positions, canvas) ? positions : {};
      Object.assign(next, resolveGroup(group.items, saved, canvas));
    }
    return next;
  }, [groups, positions, widths, liveFrames]);

  layoutRef.current = resolved;
  ghostRef.current = ghost;
  if (!moveRef.current && !resizeRef.current) {
    framesRef.current = reflowed ? categoryFrames : liveFrames;
  }

  useLayoutEffect(() => {
    const board = boardRef.current;
    if (!board) return;
    const update = () => setBoardWidth(Math.round(board.clientWidth));
    update();
    const observer = new ResizeObserver(update);
    observer.observe(board);
    return () => observer.disconnect();
  }, [framed, groups.length]);

  useEffect(() => {
    const observer = new ResizeObserver((entries) => {
      setWidths((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const entry of entries) {
          const name = (entry.target as HTMLElement).dataset.canvas;
          if (!name) continue;
          const width = Math.round(entry.contentRect.width);
          if (next[name] !== width) {
            next[name] = width;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    });
    for (const group of groups) {
      const el = canvasEls.current[group.name];
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, [groups, framed]);

  const snapshotFrames = (): Record<string, Frame> => {
    const board = boardRef.current;
    const boardRect = board?.getBoundingClientRect();
    const next: Record<string, Frame> = { ...categoryFrames };
    let fallbackY = 0;
    for (const group of groups) {
      const el = sectionEls.current[group.name];
      if (el && boardRect) {
        const rect = el.getBoundingClientRect();
        next[group.name] = clampFrame({
          x: rect.left - boardRect.left,
          y: rect.top - boardRect.top,
          width: rect.width,
          height: rect.height,
        });
        fallbackY = Math.max(fallbackY, next[group.name].y + next[group.name].height + 20);
        continue;
      }
      if (!next[group.name]) {
        const saved = categorySizes[group.name] ?? {};
        next[group.name] = clampFrame({
          x: 0,
          y: fallbackY,
          width: saved.width ?? 960,
          height: saved.height ?? 280,
        });
        fallbackY += next[group.name].height + 20;
      }
    }
    return next;
  };

  const ensureFrames = (): Record<string, Frame> => {
    if (Object.keys(framesRef.current).length > 0) {
      const next = { ...framesRef.current };
      let bottom = Math.max(0, ...Object.values(next).map((frame) => frame.y + frame.height));
      for (const group of groups) {
        if (next[group.name]) continue;
        const saved = categorySizes[group.name] ?? {};
        next[group.name] = clampFrame({
          x: 0,
          y: bottom + 20,
          width: saved.width ?? 960,
          height: saved.height ?? 280,
        });
        bottom = next[group.name].y + next[group.name].height;
      }
      framesRef.current = next;
      return next;
    }
    const snap = snapshotFrames();
    framesRef.current = snap;
    setDraftFrames(snap);
    return snap;
  };

  const updateDraft = (name: string, frame: Frame) => {
    const next = { ...framesRef.current, [name]: clampFrame(frame) };
    framesRef.current = next;
    setDraftFrames(next);
  };

  const finishDrag = () => {
    const drag = dragRef.current;
    const preview = ghostRef.current;
    if (drag?.active && preview) {
      const stack = document.elementsFromPoint(pointerRef.current.x, pointerRef.current.y);
      const canvas = stack
        .map((element) => element.closest('[data-canvas]'))
        .find((element): element is HTMLElement => element instanceof HTMLElement);
      const category = canvas?.dataset.canvas;
      if (canvas && category) {
        const rect = canvas.getBoundingClientRect();
        const tileWidth = preview.width || TILE_W;
        const maxX = Math.max(0, Math.round(rect.width - tileWidth));
        const x = Math.max(0, Math.min(Math.round(preview.x - preview.offsetX - rect.left), maxX));
        const y = Math.max(0, Math.round(preview.y - preview.offsetY - rect.top));
        onPlace(drag.name, category, {
          ...layoutRef.current,
          [drag.name]: { x, y },
        }, !reflowed);
      }
    }
    dragRef.current = null;
    dragNameRef.current = null;
    setDragName(null);
    setGhost(null);
    ghostRef.current = null;
    overCategoryRef.current = null;
    setOverCategory(null);
  };

  const finishWindow = () => {
    if (!moveRef.current && !resizeRef.current) return;
    const names = Array.from(new Set([...groups.map((group) => group.name), ...Object.keys(framesRef.current)]));
    const board = boardRef.current?.getBoundingClientRect();
    const aligned = moveRef.current && board
      ? placeByPointer(
          framesRef.current,
          names,
          moveRef.current.name,
          moveRef.current.lastX - board.left,
          moveRef.current.lastY - board.top
        )
      : alignFrames(framesRef.current, names);
    framesRef.current = aligned;
    setDraftFrames(aligned);
    moveRef.current = null;
    resizeRef.current = null;
    setActiveWindow(null);
    onCategoryFrames(aligned);
  };

  useEffect(() => {
    if (moveRef.current || resizeRef.current) return;
    setDraftFrames(null);
  }, [categoryFrames]);

  useEffect(() => {
    if (moveRef.current || resizeRef.current) return;
    const names = Array.from(new Set([...groups.map((group) => group.name), ...Object.keys(categoryFrames)]));
    if (names.length === 0 || Object.keys(categoryFrames).length === 0) return;
    const withPanels = insertMissingPanels(categoryFrames, panelNames);
    const packed = alignFrames(withPanels, names);
    if (!framesMatch(packed, categoryFrames)) onCategoryFrames(packed, false);
  }, [categoryFrames, groups, onCategoryFrames, panelNames]);

  const startMove = (name: string, event: React.PointerEvent<HTMLElement>) => {
    if (!editing || reflowed || event.button !== 0) return;
    if ((event.target as HTMLElement).closest('input, button, [data-resize]')) return;
    if (renaming === name) return;
    event.preventDefault();
    const frames = ensureFrames();
    const origin = frames[name];
    if (!origin) return;
    moveRef.current = {
      name,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      origin,
    };
    setActiveWindow(name);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const startResize = (name: string, edge: ResizeEdge, event: React.PointerEvent<HTMLElement>) => {
    if (!editing || reflowed || event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const frames = ensureFrames();
    const origin = frames[name];
    if (!origin) return;
    resizeRef.current = {
      name,
      edge,
      startX: event.clientX,
      startY: event.clientY,
      origin,
    };
    setActiveWindow(name);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onWindowPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const move = moveRef.current;
    if (move) {
      move.lastX = event.clientX;
      move.lastY = event.clientY;
      updateDraft(move.name, {
        ...move.origin,
        x: move.origin.x + event.clientX - move.startX,
        y: move.origin.y + event.clientY - move.startY,
      });
      return;
    }
    const resize = resizeRef.current;
    if (!resize) return;
    const next = { ...resize.origin };
    if (resize.edge === 'e' || resize.edge === 'se') {
      next.width = resize.origin.width + event.clientX - resize.startX;
    }
    if (resize.edge === 's' || resize.edge === 'se') {
      next.height = resize.origin.height + event.clientY - resize.startY;
    }
    updateDraft(resize.name, next);
  };

  const submitCategory = () => {
    const name = newCategory.trim();
    if (!name) return;
    onAddCategory(name);
    setNewCategory('');
    setAdding(false);
  };

  const boardHeight = framed
    ? Math.max(320, ...groups.map((group) => {
        const frame = liveFrames[group.name];
        return frame ? frame.y + frame.height : 0;
      })) + 8
    : undefined;

  return (
    <div>
      {editing && (
        <p className="mb-4 text-xs text-cyan-300/90">
          {reflowed
            ? 'Windows rearrange to fit this browser width. Widen the window to edit the saved layout. Drag icons onto any blank space, including another category. Use the pencil to rename a category, and the × to take a shortcut off the board. The container keeps running.'
            : 'Drag icons onto any blank space, including another category. Drag Coming up, Requests, or a category by its grip or title and drop it beside another window to put them in the same row, under a shorter window to stack it in that column, or above or below to start a new row. Drag its edges or corner to change the size and height. Use the pencil to rename a category, and the × to take a shortcut off the board. The container keeps running.'}
        </p>
      )}

      <div
        ref={boardRef}
        className={framed ? 'relative' : 'space-y-5'}
        style={framed ? { minHeight: boardHeight } : undefined}
      >
        {groups.map((group) => {
          const saved = categorySizes[group.name] ?? {};
          const frame = liveFrames[group.name];
          const width = widths[group.name] || frame?.width || saved.width || 960;
          const contentHeight =
            Math.max(
              TILE_H + (editing ? BLANK : 16),
              ...group.items.map((item) => (resolved[item.name]?.y ?? 0) + TILE_H),
              0
            ) + (editing ? BLANK : 16);
          const stackedHeight = saved.height;
          const boxWidth = frame?.width ?? saved.width;
          const canvasHeight = framed
            ? undefined
            : stackedHeight ?? contentHeight;
          const cornerOn = cornerHot === group.name || (resizeRef.current?.name === group.name && resizeRef.current.edge === 'se');

          return (
            <section
              key={group.name}
              ref={(el) => {
                sectionEls.current[group.name] = el;
              }}
              data-category={group.name}
              className={`group/cat flex flex-col rounded-2xl border px-2 py-3 sm:px-3 ${
                framed ? 'absolute' : 'relative'
              } ${
                overCategory === group.name ? 'border-cyan-400/70 bg-cyan-500/10' : 'border-slate-800/80 bg-slate-950/35'
              } ${activeWindow === group.name ? 'z-30 shadow-2xl shadow-black/40' : 'z-10'}`}
              style={
                framed && frame
                  ? { left: frame.x, top: frame.y, width: frame.width, height: frame.height }
                  : {
                      width: boxWidth,
                      maxWidth: '100%',
                      height: stackedHeight ? stackedHeight + 56 : undefined,
                    }
              }
            >
              <div
                className={`mb-1 flex items-center gap-2 px-1.5 ${editing ? 'cursor-grab touch-none active:cursor-grabbing' : ''}`}
                onPointerDown={(event) => startMove(group.name, event)}
                onPointerMove={onWindowPointerMove}
                onPointerUp={finishWindow}
                onPointerCancel={finishWindow}
              >
                {editing && (
                  <span
                    aria-label={`Move ${group.name}`}
                    className="flex h-6 w-5 items-center justify-center text-slate-400"
                  >
                    <GripVertical className="h-4 w-4" />
                  </span>
                )}
                {editing && !group.panel && renaming === group.name ? (
                  <input
                    aria-label={`Rename ${group.name}`}
                    defaultValue={group.name}
                    key={group.name}
                    autoFocus
                    onPointerDown={(event) => event.stopPropagation()}
                    onBlur={(event) => {
                      onRenameCategory(group.name, event.currentTarget.value);
                      setRenaming(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') event.currentTarget.blur();
                      if (event.key === 'Escape') {
                        event.currentTarget.value = group.name;
                        event.currentTarget.blur();
                      }
                    }}
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-950/70 px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-200 focus:border-cyan-500/60 focus:outline-none"
                  />
                ) : (
                  <h2 className="min-w-0 flex-1 text-xs font-semibold uppercase tracking-wider text-slate-300">{group.name}</h2>
                )}
                <span className="rounded-full bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">{group.panel ? group.count : group.items.length}</span>
                {editing && !group.panel && (
                  <>
                    <button
                      type="button"
                      aria-label={`Rename ${group.name}`}
                      onClick={() => setRenaming(group.name)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:border-cyan-400 hover:text-cyan-200"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${group.name}`}
                      onClick={() => onDeleteCategory(group.name)}
                      className="flex h-6 w-6 items-center justify-center rounded-lg border border-slate-700 text-slate-400 hover:border-red-500 hover:bg-red-600 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </>
                )}
              </div>
              {group.panel ? (
                <div className={`min-h-0 ${framed ? 'flex-1 overflow-hidden' : ''}`}>
                  {panelContent[group.name]}
                </div>
              ) : (
              <div
                ref={(el) => {
                  canvasEls.current[group.name] = el;
                }}
                data-canvas={group.name}
                className={`relative w-full ${framed ? 'min-h-0 flex-1 overflow-auto' : ''} ${editing ? 'rounded-xl border border-dashed border-slate-700/60' : ''}`}
                style={canvasHeight ? { height: canvasHeight } : undefined}
              >
                {group.items.map((container) => {
                  const running = container.state === 'running';
                  const dragging = dragName === container.name;
                  const point = resolved[container.name] ?? { x: 0, y: 0 };
                  const left = Math.max(0, Math.min(point.x, Math.max(0, width - TILE_W)));

                  const body = (
                    <>
                      <div
                        className={`relative mx-auto w-16 h-16 sm:w-[4.5rem] sm:h-[4.5rem] rounded-2xl bg-slate-900/80 border flex items-center justify-center p-3 shadow-lg transition-transform ${
                          running ? 'border-white/10' : 'border-red-500/20'
                        } group-hover:scale-105`}
                        style={{
                          boxShadow: running ? `0 8px 24px -12px ${container.accentColor}` : undefined,
                        }}
                      >
                        <ContainerIcon
                          name={container.name}
                          iconUrl={container.iconUrl}
                          accentColor={container.accentColor}
                          dimmed={!running}
                        />
                        <span
                          className={`absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full border-2 border-slate-950 ${
                            running ? 'bg-emerald-400' : 'bg-red-500'
                          }`}
                        />
                      </div>
                      <span className="mt-2 block text-center text-[11px] sm:text-xs font-medium leading-tight text-slate-200 line-clamp-2">
                        {container.name}
                      </span>
                    </>
                  );

                  return (
                    <div
                      key={container.name}
                      data-tile={container.name}
                      className={`group absolute rounded-2xl px-1.5 py-2 ${dragging ? 'opacity-40' : ''}`}
                      style={{ left, top: point.y, width: TILE_W }}
                      onPointerDown={(event) => {
                        if (!editing || event.button !== 0) return;
                        if ((event.target as HTMLElement).closest('button[aria-label^="Remove"]')) return;
                        const rect = event.currentTarget.getBoundingClientRect();
                        dragNameRef.current = container.name;
                        dragRef.current = {
                          name: container.name,
                          x: event.clientX,
                          y: event.clientY,
                          active: false,
                          offsetX: event.clientX - rect.left,
                          offsetY: event.clientY - rect.top,
                          width: rect.width,
                        };
                        pointerRef.current = { x: event.clientX, y: event.clientY };
                        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
                      }}
                      onPointerMove={(event) => {
                        const drag = dragRef.current;
                        if (!drag || drag.name !== container.name) return;
                        pointerRef.current = { x: event.clientX, y: event.clientY };
                        if (!drag.active && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 6) {
                          drag.active = true;
                          setDragName(drag.name);
                        }
                        if (!drag.active) return;
                        const nextGhost = {
                          x: event.clientX,
                          y: event.clientY,
                          offsetX: drag.offsetX,
                          offsetY: drag.offsetY,
                          width: drag.width,
                        };
                        ghostRef.current = nextGhost;
                        setGhost(nextGhost);
                        const stack = document.elementsFromPoint(event.clientX, event.clientY);
                        const category = stack
                          .map((element) => element.closest('[data-category]')?.getAttribute('data-category') ?? null)
                          .find((name) => Boolean(name)) ?? null;
                        if (category !== overCategoryRef.current) {
                          overCategoryRef.current = category;
                          setOverCategory(category);
                        }
                      }}
                      onPointerUp={finishDrag}
                      onPointerCancel={finishDrag}
                    >
                      {editing && (
                        <button
                          type="button"
                          aria-label={`Remove ${container.name}`}
                          onPointerDown={(event) => event.stopPropagation()}
                          onClick={() => onRemove(container.name)}
                          className="absolute top-0 right-0 z-10 flex h-11 w-11 items-center justify-center rounded-full border border-slate-600 bg-slate-950 text-slate-300 hover:border-red-500 hover:bg-red-600 hover:text-white sm:h-6 sm:w-6"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}

                      {editing ? (
                        <div
                          role="button"
                          aria-label={`Drag ${container.name}`}
                          className={`block w-full select-none touch-none ${dragName ? 'cursor-grabbing' : 'cursor-grab'}`}
                        >
                          {body}
                        </div>
                      ) : (
                        <div className="relative">
                          {container.webUrl ? (
                            <a
                              href={container.webUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="block"
                              title={container.name}
                            >
                              {body}
                            </a>
                          ) : (
                            <button
                              type="button"
                              className="block w-full"
                              title={`${container.name} actions`}
                              onClick={() => setMenuName(container.name)}
                            >
                              {body}
                            </button>
                          )}
                          <button
                            type="button"
                            aria-label={`Actions for ${container.name}`}
                            onClick={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              setMenuName((current) => (current === container.name ? null : container.name));
                            }}
                            className="absolute top-0 right-0 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-slate-600 bg-slate-950 text-[10px] text-slate-300 opacity-80 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
                          >
                            ⋯
                          </button>
                          {menuName === container.name && (
                            <div className="absolute left-1/2 top-full z-20 mt-1 w-32 -translate-x-1/2 rounded-xl border border-slate-700 bg-slate-950 py-1 text-left text-[11px] text-slate-200 shadow-xl">
                              {container.webUrl && (
                                <a href={container.webUrl} target="_blank" rel="noopener noreferrer" className="block px-3 py-1.5 hover:bg-slate-800">
                                  Open
                                </a>
                              )}
                              <button
                                type="button"
                                className="block w-full px-3 py-1.5 text-left hover:bg-slate-800"
                                onClick={() => {
                                  onAction?.(container.id, container.state === 'running' ? 'stop' : 'start');
                                  setMenuName(null);
                                }}
                              >
                                {container.state === 'running' ? 'Stop' : 'Start'}
                              </button>
                              {container.state === 'running' && (
                                <button
                                  type="button"
                                  className="block w-full px-3 py-1.5 text-left hover:bg-slate-800"
                                  onClick={() => {
                                    onAction?.(container.id, 'restart');
                                    setMenuName(null);
                                  }}
                                >
                                  Restart
                                </button>
                              )}
                              <button
                                type="button"
                                className="block w-full px-3 py-1.5 text-left hover:bg-slate-800"
                                onClick={() => {
                                  onOpenLogs?.(container);
                                  setMenuName(null);
                                }}
                              >
                                Logs
                              </button>
                              <button
                                type="button"
                                className="block w-full px-3 py-1.5 text-left hover:bg-slate-800"
                                onClick={() => {
                                  onEditUrl?.(container);
                                  setMenuName(null);
                                }}
                              >
                                Custom link
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              )}
              {editing && !reflowed && (
                <>
                  <div
                    data-resize="e"
                    aria-label={`Resize width of ${group.name}`}
                    className="absolute inset-y-3 right-0 z-20 w-2 cursor-ew-resize touch-none hover:bg-white"
                    onPointerDown={(event) => startResize(group.name, 'e', event)}
                    onPointerMove={onWindowPointerMove}
                    onPointerUp={finishWindow}
                    onPointerCancel={finishWindow}
                  />
                  <div
                    data-resize="s"
                    aria-label={`Resize height of ${group.name}`}
                    className="absolute inset-x-3 bottom-0 z-20 h-2 cursor-ns-resize touch-none hover:bg-white"
                    onPointerDown={(event) => startResize(group.name, 's', event)}
                    onPointerMove={onWindowPointerMove}
                    onPointerUp={finishWindow}
                    onPointerCancel={finishWindow}
                  />
                  <div
                    data-resize="se"
                    aria-label={`Resize ${group.name}`}
                    className="absolute bottom-0 right-0 z-30 h-5 w-5 cursor-nwse-resize touch-none"
                    onPointerEnter={() => setCornerHot(group.name)}
                    onPointerLeave={() => setCornerHot((current) => (current === group.name ? null : current))}
                    onPointerDown={(event) => startResize(group.name, 'se', event)}
                    onPointerMove={onWindowPointerMove}
                    onPointerUp={finishWindow}
                    onPointerCancel={finishWindow}
                  >
                    <span
                      className={`pointer-events-none absolute bottom-1 right-1 h-2.5 w-2.5 border-b-2 border-r-2 transition-colors ${
                        cornerOn ? 'border-white' : 'border-transparent group-hover/cat:border-white/35'
                      }`}
                    />
                  </div>
                </>
              )}
            </section>
          );
        })}
      </div>

      {editing && (
        <div className="mt-5">
          {adding ? (
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                submitCategory();
              }}
            >
              <input
                autoFocus
                value={newCategory}
                onChange={(event) => setNewCategory(event.target.value)}
                placeholder="Category name"
                aria-label="New category name"
                className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500/60 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAdding(false);
                  setNewCategory('');
                }}
                className="rounded-xl border border-slate-700 px-3 py-2 text-xs text-slate-300"
              >
                Cancel
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAdding(true)}
              className="flex items-center gap-2 rounded-xl border border-dashed border-slate-600 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-400 hover:text-cyan-200"
            >
              <Plus className="h-3.5 w-3.5" />
              Add category
            </button>
          )}
        </div>
      )}

      {dragName && ghost && (() => {
        const dragged = containers.find((container) => container.name === dragName);
        if (!dragged) return null;
        return (
          <div
            data-drag-ghost={dragged.name}
            className="fixed z-50 pointer-events-none rounded-2xl border border-cyan-400/70 bg-slate-950/90 px-1.5 py-2 shadow-2xl shadow-cyan-500/20"
            style={{
              left: ghost.x - ghost.offsetX,
              top: ghost.y - ghost.offsetY,
              width: ghost.width,
            }}
          >
            <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-slate-900/90 p-3 sm:h-[4.5rem] sm:w-[4.5rem]">
              <ContainerIcon
                name={dragged.name}
                iconUrl={dragged.iconUrl}
                accentColor={dragged.accentColor}
                dimmed={dragged.state !== 'running'}
              />
            </div>
            <span className="mt-2 block text-center text-[11px] font-medium leading-tight text-slate-100 sm:text-xs">
              {dragged.name}
            </span>
          </div>
        );
      })()}

      {editing && hidden.length > 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-slate-700 bg-slate-950/40 p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
            Removed ({hidden.length})
          </h3>
          <div className="flex flex-wrap gap-2">
            {hidden.map((container) => (
              <button
                key={container.name}
                type="button"
                onClick={() => onRestore(container.name)}
                className="flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:border-cyan-500/50 hover:text-cyan-200"
              >
                <Plus className="h-3.5 w-3.5 text-cyan-400" />
                <span>{container.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

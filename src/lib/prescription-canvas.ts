export const PAD_LOGICAL_WIDTH = 791;
export const PAD_LOGICAL_HEIGHT = 1024;
export const DEFAULT_BASE_STROKE_WIDTH = 2.5;
export const DEFAULT_ERASER_RADIUS = 14;
export const STYLUS_ERASER_BUTTON_MASK = 32;
export const PALM_CONTACT_THRESHOLD_PX = 40;
export const PEN_PALM_REJECTION_WINDOW_MS = 5000;

export type PointerInputType = "pen" | "touch" | "mouse" | "eraser" | string;
export type PalmRejectionMode = "smart" | "pen-only" | "off";
export type CanvasTool = "pen" | "eraser";

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
}

export interface CanvasStroke {
  color: string;
  baseWidth: number;
  pointerType: PointerInputType;
  points: StrokePoint[];
}

export interface PadRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PointerGateInput {
  pointerType: PointerInputType;
  isPrimary?: boolean;
  button?: number;
  activePointerId: number | null;
  palmRejectionMode: PalmRejectionMode;
  lastPenTimestamp: number;
  now: number;
  width?: number;
  height?: number;
}

export interface PointerSampleLike {
  clientX: number;
  clientY: number;
  pressure?: number;
  pointerType?: string;
}

export function normalizePressure(
  pressure: number | undefined,
  pointerType: PointerInputType,
): number {
  if (
    pointerType === "pen" &&
    typeof pressure === "number" &&
    Number.isFinite(pressure) &&
    pressure > 0
  ) {
    return Math.min(1, Math.max(0.1, pressure));
  }
  return 0.5;
}

export function computeStrokeWidth(
  baseWidth: number,
  pressure: number,
  pointerType: PointerInputType,
): number {
  if (pointerType === "pen") {
    const clamped = Math.min(1, Math.max(0.1, pressure));
    return Number((baseWidth * (0.55 + 0.9 * clamped)).toFixed(2));
  }
  return baseWidth;
}

export function getPadPointFromClient(
  clientX: number,
  clientY: number,
  rect: PadRect,
  pressure: number | undefined,
  pointerType: PointerInputType,
): StrokePoint {
  const safeWidth = rect.width > 0 ? rect.width : PAD_LOGICAL_WIDTH;
  const safeHeight = rect.height > 0 ? rect.height : PAD_LOGICAL_HEIGHT;
  const rawX = ((clientX - rect.left) / safeWidth) * PAD_LOGICAL_WIDTH;
  const rawY = ((clientY - rect.top) / safeHeight) * PAD_LOGICAL_HEIGHT;

  return {
    x: Math.min(PAD_LOGICAL_WIDTH, Math.max(0, rawX)),
    y: Math.min(PAD_LOGICAL_HEIGHT, Math.max(0, rawY)),
    pressure: normalizePressure(pressure, pointerType),
  };
}

export function isLikelyPalmContact(
  width: number | undefined,
  height: number | undefined,
  pointerType: PointerInputType,
): boolean {
  if (pointerType !== "touch") return false;
  const w = typeof width === "number" && Number.isFinite(width) ? width : 0;
  const h = typeof height === "number" && Number.isFinite(height) ? height : 0;
  return w > PALM_CONTACT_THRESHOLD_PX || h > PALM_CONTACT_THRESHOLD_PX;
}

export function shouldAcceptPointerDown(input: PointerGateInput): boolean {
  if (input.activePointerId !== null) {
    return false;
  }

  if (input.pointerType === "mouse" && typeof input.button === "number" && input.button !== 0) {
    return false;
  }

  if (input.pointerType === "touch") {
    if (input.isPrimary === false) {
      return false;
    }
    if (input.palmRejectionMode === "pen-only") {
      return false;
    }
    if (input.palmRejectionMode === "smart") {
      const withinPenWindow =
        input.lastPenTimestamp > 0 &&
        input.now - input.lastPenTimestamp < PEN_PALM_REJECTION_WINDOW_MS;
      if (withinPenWindow) {
        return false;
      }
      if (isLikelyPalmContact(input.width, input.height, input.pointerType)) {
        return false;
      }
    }
  }

  return true;
}

export function getSafeDpr(dpr?: number): number {
  const raw =
    typeof dpr === "number" ? dpr : typeof window !== "undefined" ? window.devicePixelRatio : 1;
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  return Math.min(4, Math.max(1, raw));
}

export function configureHiDpiCanvas(
  canvas: HTMLCanvasElement,
  dpr?: number,
): { ctx: CanvasRenderingContext2D | null; dpr: number } {
  const safeDpr = getSafeDpr(dpr);
  const targetWidth = Math.round(PAD_LOGICAL_WIDTH * safeDpr);
  const targetHeight = Math.round(PAD_LOGICAL_HEIGHT * safeDpr);

  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(safeDpr, 0, 0, safeDpr, 0, 0);
  }
  return { ctx, dpr: safeDpr };
}

export function computePadDisplayScale(containerWidth: number): number {
  if (!Number.isFinite(containerWidth) || containerWidth <= 0) {
    return 1;
  }
  return Math.min(1, Math.max(0.35, containerWidth / PAD_LOGICAL_WIDTH));
}

export function extractSamplesFromPointerEvent<T extends PointerSampleLike>(
  nativeEvent: T & { getCoalescedEvents?: () => T[] },
): T[] {
  if (typeof nativeEvent.getCoalescedEvents === "function") {
    const coalesced = nativeEvent.getCoalescedEvents();
    if (Array.isArray(coalesced) && coalesced.length > 0) {
      return coalesced;
    }
  }
  return [nativeEvent];
}

function drawDot(ctx: CanvasRenderingContext2D, point: StrokePoint, color: string, width: number) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(point.x, point.y, Math.max(0.75, width / 2), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function strokeQuadSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cx: number,
  cy: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
) {
  ctx.beginPath();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
}

function strokeLineSegment(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
) {
  ctx.beginPath();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function renderIncrementalStrokePoints(
  ctx: CanvasRenderingContext2D,
  stroke: CanvasStroke,
  previousLength: number,
) {
  const pts = stroke.points;
  if (pts.length === 0) return;

  if (previousLength === 0 && pts.length >= 1) {
    const w0 = computeStrokeWidth(stroke.baseWidth, pts[0].pressure, stroke.pointerType);
    drawDot(ctx, pts[0], stroke.color, w0);
  }

  const startIdx = Math.max(1, previousLength);
  for (let i = startIdx; i < pts.length; i++) {
    const curr = pts[i];
    const prev = pts[i - 1];
    const width = computeStrokeWidth(
      stroke.baseWidth,
      (prev.pressure + curr.pressure) / 2,
      stroke.pointerType,
    );

    if (i === 1) {
      const midX = (prev.x + curr.x) / 2;
      const midY = (prev.y + curr.y) / 2;
      strokeLineSegment(ctx, prev.x, prev.y, midX, midY, stroke.color, width);
    } else {
      const prev2 = pts[i - 2];
      const startX = (prev2.x + prev.x) / 2;
      const startY = (prev2.y + prev.y) / 2;
      const endX = (prev.x + curr.x) / 2;
      const endY = (prev.y + curr.y) / 2;
      strokeQuadSegment(ctx, startX, startY, prev.x, prev.y, endX, endY, stroke.color, width);
    }
  }
}

export function finishIncrementalStroke(ctx: CanvasRenderingContext2D, stroke: CanvasStroke) {
  const pts = stroke.points;
  if (pts.length < 2) return;
  const last = pts[pts.length - 1];
  const prev = pts[pts.length - 2];
  const startX = (prev.x + last.x) / 2;
  const startY = (prev.y + last.y) / 2;
  const width = computeStrokeWidth(
    stroke.baseWidth,
    (prev.pressure + last.pressure) / 2,
    stroke.pointerType,
  );
  strokeLineSegment(ctx, startX, startY, last.x, last.y, stroke.color, width);
}

export function renderStroke(ctx: CanvasRenderingContext2D, stroke: CanvasStroke) {
  if (stroke.points.length === 0) return;
  renderIncrementalStrokePoints(ctx, stroke, 0);
  finishIncrementalStroke(ctx, stroke);
}

export function redrawAllStrokes(ctx: CanvasRenderingContext2D, strokes: readonly CanvasStroke[]) {
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();

  for (const stroke of strokes) {
    renderStroke(ctx, stroke);
  }
}

export function cloneStrokes(strokes: readonly CanvasStroke[]): CanvasStroke[] {
  return strokes.map((stroke) => ({
    color: stroke.color,
    baseWidth: stroke.baseWidth,
    pointerType: stroke.pointerType,
    points: stroke.points.map((pt) => ({ x: pt.x, y: pt.y, pressure: pt.pressure })),
  }));
}

export function isEraserPointerInput(
  pointerType: PointerInputType,
  buttons: number | undefined,
  activeTool: CanvasTool,
): boolean {
  if (pointerType === "eraser") return true;
  if (typeof buttons === "number" && (buttons & STYLUS_ERASER_BUTTON_MASK) !== 0) {
    return true;
  }
  return activeTool === "eraser";
}

export function distancePointToSegmentSq(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) {
    const ex = px - x1;
    const ey = py - y1;
    return ex * ex + ey * ey;
  }
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  const ex = px - projX;
  const ey = py - projY;
  return ex * ex + ey * ey;
}

export function doesStrokeIntersectEraseSegment(
  stroke: CanvasStroke,
  fromPoint: { x: number; y: number },
  toPoint: { x: number; y: number },
  radius: number = DEFAULT_ERASER_RADIUS,
): boolean {
  const pts = stroke.points;
  if (pts.length === 0) return false;

  const effectiveRadius = Math.max(2, radius) + (stroke.baseWidth || DEFAULT_BASE_STROKE_WIDTH) * 0.5;
  const effectiveRadiusSq = effectiveRadius * effectiveRadius;

  const moveDx = toPoint.x - fromPoint.x;
  const moveDy = toPoint.y - fromPoint.y;
  const moveDist = Math.hypot(moveDx, moveDy);
  const stepSize = Math.max(2, radius * 0.5);
  const steps = Math.max(1, Math.ceil(moveDist / stepSize));

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = fromPoint.x + moveDx * t;
    const cy = fromPoint.y + moveDy * t;

    if (pts.length === 1) {
      const dx = cx - pts[0].x;
      const dy = cy - pts[0].y;
      if (dx * dx + dy * dy <= effectiveRadiusSq) return true;
      continue;
    }

    for (let i = 1; i < pts.length; i++) {
      if (
        distancePointToSegmentSq(cx, cy, pts[i - 1].x, pts[i - 1].y, pts[i].x, pts[i].y) <=
        effectiveRadiusSq
      ) {
        return true;
      }
    }
  }

  return false;
}

export function eraseStrokesAlongSegment(
  strokes: readonly CanvasStroke[],
  fromPoint: { x: number; y: number },
  toPoint: { x: number; y: number },
  radius: number = DEFAULT_ERASER_RADIUS,
): { remainingStrokes: CanvasStroke[]; removedCount: number } {
  const remainingStrokes: CanvasStroke[] = [];
  let removedCount = 0;

  for (const stroke of strokes) {
    if (doesStrokeIntersectEraseSegment(stroke, fromPoint, toPoint, radius)) {
      removedCount += 1;
    } else {
      remainingStrokes.push(stroke);
    }
  }

  return { remainingStrokes, removedCount };
}

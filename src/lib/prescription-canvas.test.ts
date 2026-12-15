import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_BASE_STROKE_WIDTH,
  DEFAULT_ERASER_RADIUS,
  PAD_LOGICAL_HEIGHT,
  PAD_LOGICAL_WIDTH,
  STYLUS_ERASER_BUTTON_MASK,
  type CanvasStroke,
  cloneStrokes,
  computePadDisplayScale,
  computeStrokeWidth,
  configureHiDpiCanvas,
  eraseStrokesAlongSegment,
  extractSamplesFromPointerEvent,
  finishIncrementalStroke,
  getPadPointFromClient,
  getSafeDpr,
  isEraserPointerInput,
  isLikelyPalmContact,
  normalizePressure,
  redrawAllStrokes,
  renderIncrementalStrokePoints,
  shouldAcceptPointerDown,
} from "./prescription-canvas.ts";

interface RecordedOp {
  op: string;
  args?: unknown[];
}

function createMockCanvas(width = PAD_LOGICAL_WIDTH, height = PAD_LOGICAL_HEIGHT) {
  const ops: RecordedOp[] = [];
  const canvasObj = {
    width,
    height,
    getContext: (type: string) => {
      if (type !== "2d") return null;
      return ctx as unknown as CanvasRenderingContext2D;
    },
  };
  const ctx = {
    canvas: canvasObj,
    lineCap: "butt",
    lineJoin: "miter",
    strokeStyle: "#000000",
    fillStyle: "#000000",
    lineWidth: 1,
    save: () => ops.push({ op: "save" }),
    restore: () => ops.push({ op: "restore" }),
    setTransform: (...args: unknown[]) => ops.push({ op: "setTransform", args }),
    clearRect: (...args: unknown[]) => ops.push({ op: "clearRect", args }),
    beginPath: () => ops.push({ op: "beginPath" }),
    arc: (...args: unknown[]) => ops.push({ op: "arc", args }),
    fill: () => ops.push({ op: "fill" }),
    moveTo: (...args: unknown[]) => ops.push({ op: "moveTo", args }),
    lineTo: (...args: unknown[]) => ops.push({ op: "lineTo", args }),
    quadraticCurveTo: (...args: unknown[]) => ops.push({ op: "quadraticCurveTo", args }),
    stroke: () => ops.push({ op: "stroke" }),
  };

  return {
    canvas: canvasObj as unknown as HTMLCanvasElement,
    ctx: ctx as unknown as CanvasRenderingContext2D,
    ops,
  };
}

test("Coordinate mapping handles 1:1, CSS scaling, offsets, and clamping", () => {
  const full = getPadPointFromClient(
    200,
    300,
    { left: 100, top: 50, width: PAD_LOGICAL_WIDTH, height: PAD_LOGICAL_HEIGHT },
    0.75,
    "pen",
  );
  assert.ok(Math.abs(full.x - 100) < 1e-9);
  assert.equal(full.y, 250);
  assert.equal(full.pressure, 0.75);

  // Portrait tablet CSS scale (0.5x)
  const scaled = getPadPointFromClient(
    197.75,
    256,
    { left: 0, top: 0, width: PAD_LOGICAL_WIDTH * 0.5, height: PAD_LOGICAL_HEIGHT * 0.5 },
    0.5,
    "pen",
  );
  assert.equal(Math.round(scaled.x), 396);
  assert.equal(scaled.y, 512);

  // Out-of-bounds clamping
  const clamped = getPadPointFromClient(
    -50,
    5000,
    { left: 0, top: 0, width: PAD_LOGICAL_WIDTH, height: PAD_LOGICAL_HEIGHT },
    0,
    "mouse",
  );
  assert.equal(clamped.x, 0);
  assert.equal(clamped.y, PAD_LOGICAL_HEIGHT);
  assert.equal(clamped.pressure, 0.5);
});

test("Pressure normalization and stroke width modulation", () => {
  assert.equal(normalizePressure(0, "pen"), 0.5);
  assert.equal(normalizePressure(0.02, "pen"), 0.1);
  assert.equal(normalizePressure(1.4, "pen"), 1);
  assert.equal(normalizePressure(0.9, "touch"), 0.5);
  assert.equal(normalizePressure(0.9, "mouse"), 0.5);

  const light = computeStrokeWidth(DEFAULT_BASE_STROKE_WIDTH, 0.1, "pen");
  const mid = computeStrokeWidth(DEFAULT_BASE_STROKE_WIDTH, 0.5, "pen");
  const heavy = computeStrokeWidth(DEFAULT_BASE_STROKE_WIDTH, 1.0, "pen");
  assert.ok(light < mid && mid < heavy);
  assert.equal(
    computeStrokeWidth(DEFAULT_BASE_STROKE_WIDTH, 1.0, "mouse"),
    DEFAULT_BASE_STROKE_WIDTH,
  );
  assert.equal(
    computeStrokeWidth(DEFAULT_BASE_STROKE_WIDTH, 1.0, "touch"),
    DEFAULT_BASE_STROKE_WIDTH,
  );
});

test("Palm rejection and pointer gating for pen, touch, and mouse", () => {
  const now = 10_000;

  // Pen always accepted when idle
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "pen",
      isPrimary: true,
      button: 0,
      activePointerId: null,
      palmRejectionMode: "pen-only",
      lastPenTimestamp: 0,
      now,
    }),
    true,
  );

  // Pen-only blocks touch
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "touch",
      isPrimary: true,
      activePointerId: null,
      palmRejectionMode: "pen-only",
      lastPenTimestamp: 0,
      now,
    }),
    false,
  );

  // Smart mode blocks touch shortly after pen input (palm rest)
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "touch",
      isPrimary: true,
      activePointerId: null,
      palmRejectionMode: "smart",
      lastPenTimestamp: now - 1500,
      now,
      width: 12,
      height: 12,
    }),
    false,
  );

  // Smart mode blocks large palm contact even without prior pen input
  assert.equal(isLikelyPalmContact(48, 44, "touch"), true);
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "touch",
      isPrimary: true,
      activePointerId: null,
      palmRejectionMode: "smart",
      lastPenTimestamp: 0,
      now,
      width: 55,
      height: 20,
    }),
    false,
  );

  // Smart mode allows normal finger touch when no stylus was recently used
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "touch",
      isPrimary: true,
      activePointerId: null,
      palmRejectionMode: "smart",
      lastPenTimestamp: 0,
      now,
      width: 14,
      height: 14,
    }),
    true,
  );

  // Rejects secondary touch and concurrent pointer while another pointer is active
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "touch",
      isPrimary: false,
      activePointerId: null,
      palmRejectionMode: "off",
      lastPenTimestamp: 0,
      now,
    }),
    false,
  );
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "pen",
      isPrimary: true,
      activePointerId: 7,
      palmRejectionMode: "off",
      lastPenTimestamp: 0,
      now,
    }),
    false,
  );

  // Mouse rejects right-click (button 2), accepts left-click (button 0)
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "mouse",
      button: 2,
      activePointerId: null,
      palmRejectionMode: "pen-only",
      lastPenTimestamp: 0,
      now,
    }),
    false,
  );
  assert.equal(
    shouldAcceptPointerDown({
      pointerType: "mouse",
      button: 0,
      activePointerId: null,
      palmRejectionMode: "pen-only",
      lastPenTimestamp: 0,
      now,
    }),
    true,
  );
});

test("HiDPI canvas scaling sets backing buffer and transform without resetting matching size", () => {
  assert.equal(getSafeDpr(0), 1);
  assert.equal(getSafeDpr(2), 2);
  assert.equal(getSafeDpr(6), 4);

  const { canvas, ops } = createMockCanvas(PAD_LOGICAL_WIDTH, PAD_LOGICAL_HEIGHT);
  const res = configureHiDpiCanvas(canvas, 2);
  assert.equal(res.dpr, 2);
  assert.equal(canvas.width, PAD_LOGICAL_WIDTH * 2);
  assert.equal(canvas.height, PAD_LOGICAL_HEIGHT * 2);
  assert.deepEqual(ops.at(-1), { op: "setTransform", args: [2, 0, 0, 2, 0, 0] });
});

test("Responsive display scale fits narrow screens and stays 1:1 on desktop", () => {
  assert.equal(computePadDisplayScale(1200), 1);
  assert.equal(computePadDisplayScale(791), 1);
  const tabletPortrait = computePadDisplayScale(600);
  assert.ok(tabletPortrait > 0.75 && tabletPortrait < 0.77);
  assert.equal(computePadDisplayScale(100), 0.35);
});

test("Coalesced pointer samples fall back cleanly when getCoalescedEvents is missing or empty", () => {
  const single = { clientX: 10, clientY: 20, pressure: 0.5 };
  assert.deepEqual(extractSamplesFromPointerEvent(single), [single]);

  const multi = [
    { clientX: 10, clientY: 20, pressure: 0.4 },
    { clientX: 15, clientY: 24, pressure: 0.6 },
  ];
  const withCoalesced = {
    clientX: 15,
    clientY: 24,
    pressure: 0.6,
    getCoalescedEvents: () => multi,
  };
  assert.deepEqual(extractSamplesFromPointerEvent(withCoalesced), multi);
});

test("Incremental rendering supports single dots, O(1) segment beginPath isolation, and full redraw", () => {
  const { ctx, ops } = createMockCanvas();
  const stroke: CanvasStroke = {
    color: "#1e3a8a",
    baseWidth: DEFAULT_BASE_STROKE_WIDTH,
    pointerType: "pen",
    points: [{ x: 250, y: 400, pressure: 0.5 }],
  };

  // Single tap draws dot
  renderIncrementalStrokePoints(ctx, stroke, 0);
  assert.equal(
    ops.some((o) => o.op === "arc"),
    true,
  );
  assert.equal(
    ops.some((o) => o.op === "fill"),
    true,
  );

  // Append 20 points incrementally; each segment calls its own beginPath() -> no O(N^2) cumulative path
  ops.length = 0;
  for (let i = 1; i <= 20; i++) {
    const prevLen = stroke.points.length;
    stroke.points.push({ x: 250 + i * 4, y: 400 + i * 2, pressure: 0.6 });
    renderIncrementalStrokePoints(ctx, stroke, prevLen);
  }
  finishIncrementalStroke(ctx, stroke);

  const beginPaths = ops.filter((o) => o.op === "beginPath").length;
  const strokes = ops.filter((o) => o.op === "stroke").length;
  assert.equal(beginPaths, 21);
  assert.equal(strokes, 21);

  // Redraw clears and re-renders complete stroke
  ops.length = 0;
  redrawAllStrokes(ctx, [stroke]);
  assert.equal(
    ops.some((o) => o.op === "clearRect"),
    true,
  );
  assert.equal(ops.filter((o) => o.op === "stroke").length, 21);
});

test("PrescriptionsPage source uses Pointer Events, touch-none, refs, and preserves existing features", () => {
  const pagePath = path.resolve(import.meta.dirname, "../routes/_dashboard/prescriptions.tsx");
  const pageSource = fs.readFileSync(pagePath, "utf8");

  assert.match(pageSource, /onPointerDown=\{handlePointerDown\}/);
  assert.match(pageSource, /onPointerMove=\{handlePointerMove\}/);
  assert.match(pageSource, /onPointerUp=/);
  assert.match(pageSource, /onPointerCancel=/);
  assert.match(pageSource, /onLostPointerCapture=/);
  assert.match(pageSource, /setPointerCapture/);
  assert.match(pageSource, /releasePointerCapture/);
  assert.match(pageSource, /touch-none/);
  assert.match(pageSource, /isDrawingRef/);
  assert.match(pageSource, /strokesRef/);
  assert.doesNotMatch(pageSource, /onMouseDown=/);
  assert.doesNotMatch(pageSource, /onTouchStart=/);

  // Preserved features check
  assert.match(pageSource, /prescription_template\.jpg/);
  assert.match(pageSource, /generateCompositeCanvas/);
  assert.match(pageSource, /handleUploadAndSave/);
  assert.match(pageSource, /handleDownloadDirectImage/);
  assert.match(pageSource, /@media print/);
  assert.match(pageSource, /Prescription History/);
});

test("Eraser input detection supports toolbar eraser, pointerType eraser, and stylus button 32", () => {
  assert.equal(isEraserPointerInput("pen", 1, "pen"), false);
  assert.equal(isEraserPointerInput("pen", 1, "eraser"), true);
  assert.equal(isEraserPointerInput("eraser", 1, "pen"), true);
  assert.equal(isEraserPointerInput("pen", STYLUS_ERASER_BUTTON_MASK, "pen"), true);
  assert.equal(isEraserPointerInput("pen", 1 | STYLUS_ERASER_BUTTON_MASK, "pen"), true);
});

test("Stroke eraser removes only touched strokes and preserves surrounding ink", () => {
  const line1: CanvasStroke = {
    color: "#1e3a8a",
    baseWidth: DEFAULT_BASE_STROKE_WIDTH,
    pointerType: "pen",
    points: [
      { x: 250, y: 400, pressure: 0.5 },
      { x: 350, y: 400, pressure: 0.5 },
    ],
  };
  const line2: CanvasStroke = {
    color: "#1e3a8a",
    baseWidth: DEFAULT_BASE_STROKE_WIDTH,
    pointerType: "pen",
    points: [
      { x: 250, y: 460, pressure: 0.5 },
      { x: 350, y: 460, pressure: 0.5 },
    ],
  };
  const dot3: CanvasStroke = {
    color: "#000000",
    baseWidth: DEFAULT_BASE_STROKE_WIDTH,
    pointerType: "pen",
    points: [{ x: 260, y: 520, pressure: 0.5 }],
  };

  const original = [line1, line2, dot3];
  const snapshot = cloneStrokes(original);

  // Fast swipe across line2 only
  const { remainingStrokes, removedCount } = eraseStrokesAlongSegment(
    original,
    { x: 300, y: 435 },
    { x: 300, y: 485 },
    DEFAULT_ERASER_RADIUS,
  );

  assert.equal(removedCount, 1);
  assert.equal(remainingStrokes.length, 2);
  assert.deepEqual(remainingStrokes[0], line1);
  assert.deepEqual(remainingStrokes[1], dot3);

  // Snapshot remains untouched for Undo
  assert.equal(snapshot.length, 3);
  snapshot[0].points[0].x = 999;
  assert.equal(line1.points[0].x, 250);
});

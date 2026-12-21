import { getStroke } from 'perfect-freehand';

const INK = '#17110a';

/**
 * Smooth, pressure-style ink on a canvas.
 *
 * - Every stroke is kept as points (as fractions of the canvas width), so resizing
 *   the window just re-renders it at the new size, with no scaling math.
 * - Finished strokes live on an offscreen layer; only the stroke being drawn is
 *   redrawn each frame, so it stays fast however much has been written.
 * - Uses every mouse/pen sample the browser collected between frames
 *   (getCoalescedEvents), so fast strokes are smooth instead of angular.
 */
export function initSignature(canvas, opts = {}) {
    const ctx = canvas.getContext('2d');
    const layer = document.createElement('canvas'); // finished strokes
    const lctx = layer.getContext('2d');

    const strokes = []; // finished: { pts: [[x, y, pressure], ...], pen }
    let live = null;    // stroke being drawn
    let enabled = false;
    let w = 0;
    let h = 0;
    let ratio = 1;
    let rect = null;
    let raf = 0;
    const listeners = new Set();
    const activeTouches = new Set();
    let isMultiTouch = false;
    let capturedPointerId = null;

    // Look of the ink: tweak these
    const look = {
        size: 0.0105,       // pen width, as a fraction of canvas width
        thinning: 0.55,     // how much faster strokes get thinner (0 = constant width)
        smoothing: 0.65,    // how much the outline's edges are rounded off
        streamline: 0.4,    // how much input jitter is smoothed (higher = smoother, but trails the pen more)
        endTaper: 2.5,      // tail at the end of a stroke, in pen widths
        ...opts,
    };

    const outline = (stroke, last) => {
        const size = w * look.size;
        return getStroke(
            stroke.pts.map(([x, y, p]) => [x * w, y * w, p]),
            {
                size,
                thinning: look.thinning,
                smoothing: look.smoothing,
                streamline: look.streamline,
                simulatePressure: !stroke.pen,
                last,
                start: { taper: 0, cap: true },
                end: { taper: size * look.endTaper, cap: true },
            },
        );
    };

    // Outline points -> a smooth closed path (quadratic curves through the midpoints)
    const toPath = (pts) => {
        const path = new Path2D();
        if (pts.length < 2) return path;
        path.moveTo(pts[0][0], pts[0][1]);
        for (let i = 0; i < pts.length; i++) {
            const [x0, y0] = pts[i];
            const [x1, y1] = pts[(i + 1) % pts.length];
            path.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
        }
        path.closePath();
        return path;
    };

    const paint = (c, stroke, last) => {
        c.fillStyle = INK;
        c.fill(toPath(outline(stroke, last)));
    };

    const frame = () => {
        raf = 0;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(layer, 0, 0);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        if (live) paint(ctx, live, false);
    };
    const schedule = () => { if (!raf) raf = requestAnimationFrame(frame); };

    const resize = () => {
        const r = canvas.getBoundingClientRect();
        if (!r.width || !r.height) return;
        w = r.width;
        h = r.height;
        ratio = Math.max(window.devicePixelRatio || 1, 2);
        canvas.width = layer.width = Math.round(w * ratio);
        canvas.height = layer.height = Math.round(h * ratio);
        lctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        for (const s of strokes) paint(lctx, s, true);
        frame();
    };
    new ResizeObserver(resize).observe(canvas);
    resize();

    // ---- input ----
    const addPoint = (e) => {
        const x = (e.clientX - rect.left) / w;
        const y = (e.clientY - rect.top) / w;
        const last = live.pts[live.pts.length - 1];
        if (last && Math.hypot(x - last[0], y - last[1]) * w < 1) return; // skip near-duplicate points (fast mice report many per pixel)
        live.pts.push([x, y, e.pressure || 0.5]);
    };

    const finish = () => {
        if (!live) return;
        const done = live;
        live = null;
        if (done.pts.length) {
            strokes.push(done);
            paint(lctx, done, true);
        }
        frame();
        listeners.forEach((cb) => cb());
    };

    const undo = () => {
        if (!strokes.length) return false;
        strokes.pop();
        lctx.setTransform(1, 0, 0, 1, 0, 0);
        lctx.clearRect(0, 0, layer.width, layer.height);
        lctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        for (const s of strokes) paint(lctx, s, true);
        frame();
        listeners.forEach((cb) => cb());
        return true;
    };

    const cancelLive = () => {
        if (live) {
            live = null;
            frame();
        }
        if (capturedPointerId !== null) {
            try {
                if (canvas.hasPointerCapture(capturedPointerId)) {
                    canvas.releasePointerCapture(capturedPointerId);
                }
            } catch {}
            capturedPointerId = null;
        }
    };

    // Global touch listeners to detect multi-finger zoom anywhere on screen
    const handleTouchStart = (e) => {
        if (e.touches && e.touches.length >= 2) {
            isMultiTouch = true;
            cancelLive();
        }
    };

    const handleTouchEnd = (e) => {
        if (!e.touches || e.touches.length < 2) {
            isMultiTouch = false;
            if (!e.touches || e.touches.length === 0) {
                activeTouches.clear();
            }
        }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', (e) => {
        if (e.touches && e.touches.length >= 2) {
            isMultiTouch = true;
            cancelLive();
        }
    }, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });

    canvas.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'touch') {
            activeTouches.add(e.pointerId);
            if (activeTouches.size >= 2 || isMultiTouch) {
                isMultiTouch = true;
                cancelLive();
                return;
            }
        }
        if (!e.isPrimary || e.button !== 0 || isMultiTouch) return;
        if (!enabled) {
            if (opts.onAutoEnable) {
                opts.onAutoEnable(e);
            } else {
                enabled = true;
            }
        }
        if (!enabled) return;
        rect = canvas.getBoundingClientRect();
        try {
            canvas.setPointerCapture(e.pointerId);
            capturedPointerId = e.pointerId;
        } catch {}
        live = { pts: [], pen: e.pointerType === 'pen' };
        addPoint(e);
        schedule();
    });

    canvas.addEventListener('pointermove', (e) => {
        if (e.pointerType === 'touch' && (activeTouches.size >= 2 || isMultiTouch)) {
            cancelLive();
            return;
        }
        if (!live) return;
        const samples = e.getCoalescedEvents?.();
        for (const s of samples?.length ? samples : [e]) addPoint(s);
        schedule();
    });

    const handlePointerEnd = (e) => {
        if (e.pointerType === 'touch') {
            activeTouches.delete(e.pointerId);
            if (activeTouches.size < 2) {
                isMultiTouch = false;
            }
        }
        if (capturedPointerId === e.pointerId) {
            capturedPointerId = null;
        }
        finish();
    };

    canvas.addEventListener('pointerup', handlePointerEnd);
    canvas.addEventListener('pointercancel', handlePointerEnd);

    return {
        enable: () => { enabled = true; },
        disable: () => { enabled = false; finish(); },
        clear: () => {
            strokes.length = 0;
            live = null;
            lctx.setTransform(1, 0, 0, 1, 0, 0);
            lctx.clearRect(0, 0, layer.width, layer.height);
            lctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            frame();
            listeners.forEach((cb) => cb());
        },
        undo,
        canUndo: () => strokes.length > 0,
        isEmpty: () => strokes.length === 0 && !live,
        onChange: (cb) => listeners.add(cb),
    };
}

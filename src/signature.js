import SignaturePad from 'signature_pad';

export function initSignature(canvas, opts = {}) {
    const pad = new SignaturePad(canvas, {
        minWidth: 0.8, maxWidth: 2.8, velocityFilterWeight: 0.7,
        penColor: '#17110a', ...opts,
    });
    pad.off();

    let lastW = 0;
    let lastH = 0;

    const resize = () => {
        const { width, height } = canvas.getBoundingClientRect();
        if (!width || !height) return;

        let data = pad.toData();
        if (lastW && (width !== lastW || height !== lastH)) {
            const sx = width / lastW;
            const sy = height / lastH;
            data = data.map((stroke) => ({
                ...stroke,
                points: stroke.points.map((p) => ({ ...p, x: p.x * sx, y: p.y * sy })),
            }));
        }
        lastW = width;
        lastH = height;

        const ratio = Math.max(window.devicePixelRatio || 1, 2);
        canvas.width = width * ratio;
        canvas.height = height * ratio;
        canvas.getContext('2d').scale(ratio, ratio);
        pad.clear();
        pad.fromData(data);
    };
    new ResizeObserver(resize).observe(canvas);
    resize();

    return {
        enable: () => pad.on(),
        disable: () => pad.off(),
        clear: () => pad.clear(),
        isEmpty: () => pad.isEmpty(),
        onChange: (cb) => pad.addEventListener('endStroke', cb),
    };
}

import SignaturePad from 'signature_pad';

export function initSignature(canvas, opts = {}) {
    const pad = new SignaturePad(canvas, {
        minWidth: 0.8, maxWidth: 2.8, velocityFilterWeight: 0.7,
        penColor: '#000000', ...opts,
    });
    pad.off();

    const resize = () => {
        const data = pad.toData();
        const ratio = Math.max(window.devicePixelRatio || 1, 1);
        const { width, height } = canvas.getBoundingClientRect();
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
    };
}
const NATIVE_WIDTH = 1080; // scroll.png width
const NATIVE_HEIGHT = 1798; // scroll.png height

let scrollImgPromise = null;
function getScrollImage() {
    if (!scrollImgPromise) {
        scrollImgPromise = new Promise((resolve, reject) => {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('Failed to load scroll image'));
            img.src = '/assets/scroll.png';
        });
    }
    return scrollImgPromise;
}

export async function exportScroll(el, { backgroundColor = '#1b1713', width = NATIVE_WIDTH } = {}) {
    const canvasEl = el.tagName === 'CANVAS' ? el : el.querySelector('canvas');
    const scrollImg = await getScrollImage();

    const nativeW = scrollImg.naturalWidth || NATIVE_WIDTH;
    const nativeH = scrollImg.naturalHeight || NATIVE_HEIGHT;
    const scale = width / nativeW;
    const targetWidth = Math.round(width);
    const targetHeight = Math.round(nativeH * scale);

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = targetWidth;
    exportCanvas.height = targetHeight;
    const ctx = exportCanvas.getContext('2d');

    if (backgroundColor && backgroundColor !== 'transparent') {
        ctx.fillStyle = backgroundColor;
        ctx.fillRect(0, 0, targetWidth, targetHeight);
    }

    // Draw the parchment scroll background
    ctx.drawImage(scrollImg, 0, 0, targetWidth, targetHeight);

    // Draw the signature canvas onto the writable parchment area
    if (canvasEl && canvasEl.width > 0 && canvasEl.height > 0) {
        const writeLeft = 0.116 * targetWidth;
        const writeTop = 0.022 * targetHeight;
        const writeWidth = 0.769 * targetWidth;
        const writeHeight = 0.92 * targetHeight;
        ctx.drawImage(canvasEl, writeLeft, writeTop, writeWidth, writeHeight);
    }

    return new Promise((resolve, reject) => {
        exportCanvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Export failed'));
        }, 'image/png');
    });
}

export async function copyScrollToClipboard(el, opts) {
    if (!navigator.clipboard?.write) {
        throw new Error('Clipboard API not supported');
    }
    const blobPromise = exportScroll(el, opts);
    let item;
    try {
        // Modern Safari/WebKit supports passing a Promise<Blob> to preserve user gesture activation
        item = new ClipboardItem({ 'image/png': blobPromise });
    } catch {
        // Fallback for browsers requiring resolved Blob
        const blob = await blobPromise;
        item = new ClipboardItem({ 'image/png': blob });
    }
    await navigator.clipboard.write([item]);
    return await blobPromise;
}

export function downloadBlob(blob, name = 'signature.png') {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

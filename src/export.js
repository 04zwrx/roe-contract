const NATIVE_WIDTH = 1080; // scroll.png width
const NATIVE_HEIGHT = 1798; // scroll.png height

function getScrollImageUrl() {
    const base = import.meta.env.BASE_URL || './';
    const path = base.endsWith('/') ? `${base}assets/scroll.png` : `${base}/assets/scroll.png`;
    return new URL(path, window.location.href).href;
}

let scrollImgPromise = null;
function getScrollImage() {
    if (!scrollImgPromise) {
        scrollImgPromise = new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => {
                // Fallback to relative path if URL constructor failed
                const fallback = new Image();
                fallback.onload = () => resolve(fallback);
                fallback.onerror = () => reject(new Error('Failed to load scroll image'));
                fallback.src = './assets/scroll.png';
            };
            img.src = getScrollImageUrl();
        });
    }
    return scrollImgPromise;
}

// Preload the scroll image immediately so it's ready when user taps export
if (typeof window !== 'undefined') {
    getScrollImage().catch(() => {});
}

function dataURLToBlob(dataUrl) {
    const parts = dataUrl.split(';base64,');
    const contentType = parts[0].split(':')[1];
    const raw = window.atob(parts[1]);
    const uInt8Array = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; ++i) {
        uInt8Array[i] = raw.charCodeAt(i);
    }
    return new Blob([uInt8Array], { type: contentType });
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
        if (exportCanvas.toBlob) {
            exportCanvas.toBlob((blob) => {
                if (blob) {
                    resolve(blob);
                } else {
                    try {
                        const dataUrl = exportCanvas.toDataURL('image/png');
                        resolve(dataURLToBlob(dataUrl));
                    } catch (err) {
                        reject(err);
                    }
                }
            }, 'image/png');
        } else {
            try {
                const dataUrl = exportCanvas.toDataURL('image/png');
                resolve(dataURLToBlob(dataUrl));
            } catch (err) {
                reject(err);
            }
        }
    });
}

export async function copyScrollToClipboard(el, opts) {
    const blobPromise = exportScroll(el, opts);

    // 1. Try Clipboard API
    if (navigator.clipboard?.write) {
        try {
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
        } catch (clipErr) {
            console.warn('Direct clipboard write failed, attempting share fallback', clipErr);
        }
    }

    // 2. Fallback for mobile devices: Web Share API (opens native share sheet with Copy / Save Image options)
    const blob = await blobPromise;
    const file = new File([blob], 'roe-contract.png', { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
            files: [file],
            title: 'ROE Contract',
        });
        return blob;
    }

    throw new Error('Clipboard copy not supported on this device');
}

export async function downloadBlob(blob, name = 'roe-contract.png') {
    const file = new File([blob], name, { type: 'image/png' });

    // On mobile devices, native share sheet is the most reliable way to save to Camera Roll or Files
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') || (navigator.maxTouchPoints > 1 && /Macintosh/i.test(navigator.userAgent || ''));
    if (isMobile && navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
            await navigator.share({
                files: [file],
                title: 'ROE Contract',
            });
            return;
        } catch (err) {
            if (err.name === 'AbortError') return; // User cancelled share sheet
            // Otherwise fallback to anchor download
        }
    }

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
        a.remove();
        URL.revokeObjectURL(url);
    }, 60000);
}

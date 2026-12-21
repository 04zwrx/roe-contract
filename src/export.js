import { toBlob } from 'html-to-image';

const NATIVE_WIDTH = 1080; // scroll.png width

export async function exportScroll(el, { backgroundColor = '#1b1713', width = NATIVE_WIDTH } = {}) {
    await document.fonts.ready;
    const blob = await toBlob(el, {
        pixelRatio: width / el.offsetWidth,
        backgroundColor,
        cacheBust: true,
        filter: (node) => !node.classList?.contains('no-export'),
    });
    if (!blob) throw new Error('Export failed');
    return blob;
}

export async function copyScrollToClipboard(el, opts) {
    const blob = await exportScroll(el, opts);
    if (!navigator.clipboard?.write) {
        throw new Error('Clipboard API not supported');
    }
    await navigator.clipboard.write([
        new ClipboardItem({ 'image/png': blob })
    ]);
    return blob;
}

export function downloadBlob(blob, name = 'signature.png') {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

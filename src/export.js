import { toBlob } from 'html-to-image';

export async function exportScroll(el, { pixelRatio = 2, backgroundColor = '#ffffff' } = {}) {
    await document.fonts.ready;
    return toBlob(el, {
        pixelRatio,
        backgroundColor,
        cacheBust: true,
        filter: (node) => !node.classList?.contains('no-export'),
    });
}

export function downloadBlob(blob, name = 'signature.png') {
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
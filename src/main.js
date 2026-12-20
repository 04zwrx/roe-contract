import { initSignature } from './signature.js';
import { exportScroll, downloadBlob } from './export.js';

const scroll = document.querySelector('#scroll');
const sig = initSignature(document.querySelector('#signature-canvas'));

document.querySelector('#quill').addEventListener('click', () => {
    sig.enable();
    scroll.classList.add('writing');
});
document.querySelector('#download').addEventListener('click', async () => {
    if (sig.isEmpty()) return;
    downloadBlob(await exportScroll(scroll));
});
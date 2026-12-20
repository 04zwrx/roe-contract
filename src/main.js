import { initSignature } from './signature.js';
import { exportScroll, downloadBlob } from './export.js';

const body = document.body;
const scroll = document.querySelector('#scroll');
const ink = document.querySelector('#ink');
const clearBtn = document.querySelector('#clear');
const downloadBtn = document.querySelector('#download');
const quill = document.querySelector('#quill-cursor');

const sig = initSignature(document.querySelector('#signature-canvas'));

const syncButtons = () => {
    const empty = sig.isEmpty();
    clearBtn.disabled = empty;
    downloadBtn.disabled = empty;
};
sig.onChange(syncButtons);

function setWriting(on) {
    body.classList.toggle('writing', on);
    ink.classList.toggle('active', on);
    ink.setAttribute('aria-pressed', String(on));
    on ? sig.enable() : sig.disable();
    if (!on) quill.classList.remove('visible');
}

ink.addEventListener('click', () => setWriting(!body.classList.contains('writing')));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setWriting(false); });

// Quill cursor
document.addEventListener('pointermove', (e) => {
    if (!body.classList.contains('writing') || e.pointerType === 'touch') return;
    quill.style.setProperty('--x', e.clientX);
    quill.style.setProperty('--y', e.clientY);
    quill.classList.toggle('visible', !e.target.closest('button'));
});
document.documentElement.addEventListener('mouseleave', () => quill.classList.remove('visible'));

clearBtn.addEventListener('click', () => {
    sig.clear();
    syncButtons();
});

downloadBtn.addEventListener('click', async () => {
    if (sig.isEmpty()) return;
    const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    downloadBlob(await exportScroll(scroll, { backgroundColor }));
});

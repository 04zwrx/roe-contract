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

function placeQuill(e) {
    // Individual `translate` property: moves the quill without re-computing its CSS each time
    quill.style.translate = `${e.clientX}px ${e.clientY}px`;
    quill.classList.add('visible');
}

function setWriting(on) {
    body.classList.toggle('writing', on);
    ink.classList.toggle('active', on);
    ink.setAttribute('aria-pressed', String(on));
    on ? sig.enable() : sig.disable();
    if (!on) quill.classList.remove('visible');
}

ink.addEventListener('click', (e) => {
    const on = !body.classList.contains('writing');
    setWriting(on);
    // Show the quill right where the pointer is, without waiting for the next mouse move
    if (on && e.pointerType !== 'touch' && (e.clientX || e.clientY)) placeQuill(e);
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setWriting(false); });

// Quill cursor
document.addEventListener('pointermove', (e) => {
    if (!body.classList.contains('writing') || e.pointerType === 'touch') return;
    placeQuill(e); // stays visible everywhere, including over the buttons and the inkwell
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

import { initSignature } from './signature.js';
import { exportScroll, copyScrollToClipboard, downloadBlob } from './export.js';

const body = document.body;
const scroll = document.querySelector('#scroll');
const ink = document.querySelector('#ink');
const undoBtn = document.querySelector('#undo');
const copyBtn = document.querySelector('#copy');
const clearBtn = document.querySelector('#clear');
const downloadBtn = document.querySelector('#download');
const quill = document.querySelector('#quill-cursor');
const toolsDock = document.querySelector('#tools-dock');
const toolsPanel = document.querySelector('#tools');
const toolsToggle = document.querySelector('#tools-toggle');

const vibrate = (pattern = 10) => {
    try {
        navigator.vibrate?.(pattern);
    } catch {}
};

function placeQuill(e) {
    // Individual `translate` property: moves the quill without re-computing its CSS each time
    quill.style.translate = `${e.clientX}px ${e.clientY}px`;
    quill.classList.add('visible');
}

function setWriting(on) {
    body.classList.toggle('writing', on);
    ink.classList.toggle('active', on);
    ink.setAttribute('aria-pressed', String(on));
    ink.setAttribute('title', on ? 'Put down quill (Space / I / Esc)' : 'Pick up quill (Space / I)');
    on ? sig.enable() : sig.disable();
    if (!on) quill.classList.remove('visible');
}

const sig = initSignature(document.querySelector('#signature-canvas'), {
    onAutoEnable: (e) => {
        setWriting(true);
        vibrate(10);
        if (e && e.pointerType !== 'touch' && (e.clientX || e.clientY)) {
            placeQuill(e);
        }
    },
});

const syncButtons = () => {
    const empty = sig.isEmpty();
    const canUndo = sig.canUndo();
    undoBtn.disabled = !canUndo;
    copyBtn.disabled = empty;
    clearBtn.disabled = empty;
    downloadBtn.disabled = empty;
};
sig.onChange(syncButtons);

ink.addEventListener('click', (e) => {
    const on = !body.classList.contains('writing');
    setWriting(on);
    vibrate(10);
    // Show the quill right where the pointer is, without waiting for the next mouse move
    if (on && e.pointerType !== 'touch' && (e.clientX || e.clientY)) placeQuill(e);
});

// Show / hide the tools: slides the toolbar off to the left (see #tools-dock in the CSS)
function setToolsOpen(open) {
    toolsDock.classList.toggle('collapsed', !open);
    toolsPanel.inert = !open; // hidden buttons can't be tabbed to while off-screen
    const label = open ? 'Hide tools' : 'Show tools';
    toolsToggle.setAttribute('aria-expanded', String(open));
    toolsToggle.setAttribute('aria-label', label);
    toolsToggle.setAttribute('title', label);
}
toolsToggle.addEventListener('click', () => {
    setToolsOpen(toolsDock.classList.contains('collapsed'));
    vibrate(10);
});

// Quill cursor
document.addEventListener('pointermove', (e) => {
    if (!body.classList.contains('writing') || e.pointerType === 'touch') return;
    placeQuill(e); // stays visible everywhere, including over the buttons and the inkwell
});
document.documentElement.addEventListener('mouseleave', () => quill.classList.remove('visible'));

undoBtn.addEventListener('click', () => {
    if (sig.undo()) {
        vibrate(10);
        syncButtons();
    }
});

copyBtn.addEventListener('click', async () => {
    if (sig.isEmpty()) return;
    vibrate(10);
    const originalText = copyBtn.textContent;
    try {
        copyBtn.disabled = true;
        copyBtn.textContent = 'Copying...';
        const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
        await copyScrollToClipboard(scroll, { backgroundColor });
        copyBtn.textContent = 'Copied!';
        vibrate([10, 40, 10]);
    } catch (err) {
        console.error('Failed to copy to clipboard', err);
        copyBtn.textContent = 'Failed';
    } finally {
        setTimeout(() => {
            copyBtn.textContent = originalText;
            syncButtons();
        }, 1500);
    }
});

clearBtn.addEventListener('click', () => {
    sig.clear();
    vibrate(15);
    syncButtons();
});

downloadBtn.addEventListener('click', async () => {
    if (sig.isEmpty()) return;
    vibrate(10);
    const originalText = downloadBtn.textContent;
    try {
        downloadBtn.disabled = true;
        downloadBtn.textContent = 'Saving...';
        const backgroundColor = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
        const blob = await exportScroll(scroll, { backgroundColor });
        await downloadBlob(blob, 'roe-contract.png');
        downloadBtn.textContent = 'Saved!';
        vibrate([10, 40, 10]);
    } catch (err) {
        console.error('Failed to download', err);
        downloadBtn.textContent = 'Failed';
    } finally {
        setTimeout(() => {
            downloadBtn.textContent = originalText;
            syncButtons();
        }, 1500);
    }
});

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
    // Ignore when focused in text inputs if any exist
    if (e.target.matches?.('input, textarea, [contenteditable="true"]')) return;

    const key = e.key;
    const isCtrlOrCmd = e.ctrlKey || e.metaKey;

    if (isCtrlOrCmd && key.toLowerCase() === 'z') {
        e.preventDefault();
        if (sig.undo()) {
            vibrate(10);
            syncButtons();
        }
        return;
    }

    if (isCtrlOrCmd && key.toLowerCase() === 's') {
        e.preventDefault();
        if (!sig.isEmpty()) {
            downloadBtn.click();
        }
        return;
    }

    if (isCtrlOrCmd && key.toLowerCase() === 'c') {
        if (!sig.isEmpty() && !window.getSelection()?.toString()) {
            e.preventDefault();
            copyBtn.click();
        }
        return;
    }

    if (!isCtrlOrCmd && !e.altKey) {
        if (key === 'Escape') {
            setWriting(false);
            vibrate(10);
            return;
        }

        if (key === ' ' || key.toLowerCase() === 'i') {
            e.preventDefault();
            const on = !body.classList.contains('writing');
            setWriting(on);
            vibrate(10);
            return;
        }

        if (key.toLowerCase() === 'c' || key === 'Delete' || key === 'Backspace') {
            if (!sig.isEmpty()) {
                e.preventDefault();
                sig.clear();
                vibrate(15);
                syncButtons();
            }
            return;
        }
    }
});

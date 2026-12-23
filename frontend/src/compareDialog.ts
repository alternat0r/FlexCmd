// Two or three files side by side, with what differs marked.

import {align, differs, splitLines} from './compareLines';
import {button, closePopover, make} from './ui';

export function showCompare(files: {name: string; text: string}[]) {
    if (document.querySelector('.quit')) return;
    closePopover();
    const before = document.activeElement as HTMLElement | null;
    const overlay = make('div', 'settings quit compare');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Compare files');

    const rows = align(files.map(file => splitLines(file.text)));
    const changed = rows.filter(differs).length;
    const grid = make('div', 'grid');
    grid.style.setProperty('--files', String(files.length));
    for (const file of files) {
        const head = make('div', 'head', file.name);
        head.title = file.name;
        grid.append(head);
    }
    // Each file counts its own lines.
    const counted = files.map(() => 0);
    const marks: HTMLElement[] = [];
    for (const row of rows) {
        const on = differs(row);
        row.forEach((cell, k) => {
            const element = make('div', cell === undefined ? 'cell none' : 'cell');
            if (on) element.classList.add('differs');
            if (cell !== undefined) {
                element.append(make('span', 'n', String(++counted[k])), document.createTextNode(cell));
            }
            grid.append(element);
            if (on && k === 0) marks.push(element);
        });
    }

    const message = make('p', 'message');
    message.setAttribute('role', 'status');
    message.textContent = changed ? `${changed} of ${rows.length} lines differ.` : 'The files are the same.';
    const close = button('primary', 'Close');
    let at = -1;
    const jump = (by: number) => {
        if (!marks.length) return;
        at = (at + by + marks.length) % marks.length;
        marks[at].scrollIntoView({block: 'center'});
        message.textContent = `Difference ${at + 1} of ${marks.length}.`;
    };
    const previous = button('plain', '↑ Previous');
    const following = button('plain', '↓ Next');
    previous.addEventListener('click', () => jump(-1));
    following.addEventListener('click', () => jump(1));
    previous.disabled = following.disabled = marks.length === 0;
    const footer = make('div', 'footer');
    footer.append(previous, following, close);

    const box = make('div', 'box');
    const body = make('div', 'body');
    body.append(grid);
    box.append(make('h1', '', 'Compare'), body, message, footer);
    overlay.append(box);

    const finish = () => {
        overlay.remove();
        before?.focus();
    };
    close.addEventListener('click', finish);
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') finish();
        else if (event.key === 'F3' || (event.key === 'n' && event.altKey)) jump(event.shiftKey ? -1 : 1);
        else return;
        event.preventDefault();
        event.stopPropagation();
    });
    overlay.addEventListener('mousedown', event => {
        if (event.target === overlay) finish();
    });
    document.body.append(overlay);
    close.focus();
}

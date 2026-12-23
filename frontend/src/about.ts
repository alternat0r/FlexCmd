// What FlexCmd is and which version this is, with where to read more.

import {BrowserOpenURL, ClipboardSetText} from '../wailsjs/runtime/runtime';
import iconUrl from './assets/icon.png';
import {button, closePopover, make} from './ui';

const home = 'https://github.com/alternat0r/FlexCmd';
const links: [string, string][] = [
    ['Website', home],
    ['What’s new', `${home}/releases`],
    ['Privacy', `${home}/blob/main/PRIVACY.md`],
    ['Licence', `${home}/blob/main/LICENSE`],
];

// MILLION is the count of keys that earns the badge.
export const MILLION = 1_000_000;

// badge is the mark of a user who has typed a million keys or more, to show
// beside the version; there is none before that.
function badge(typed: number): HTMLElement[] {
    if (typed < MILLION) return [];
    const mark = make('p', 'badge', `★ Million Keys Club · ${typed.toLocaleString()} keys typed`);
    mark.title = `${typed.toLocaleString()} keys typed in FlexCmd`;
    return [mark];
}

export function showAbout(options: {
    version: string;
    windowsBuild: number;
    admin: boolean;
    typed: number; // keys pressed in all, over every run
    checkForUpdate?(): Promise<string>; // says what it found; not there where updates are not offered
}) {
    if (document.querySelector('.quit')) return;
    closePopover();
    const before = document.activeElement as HTMLElement | null;
    // "quit" marks a question over everything else: keys go nowhere else.
    const overlay = make('div', 'settings quit about');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'About FlexCmd');

    const details = `FlexCmd ${options.version} · Windows build ${options.windowsBuild}${options.admin ? ' · Administrator' : ''}`;
    const icon = make('img');
    Object.assign(icon, {src: iconUrl, alt: ''});
    const list = make('nav');
    for (const [name, url] of links) {
        const link = button('link', name);
        link.title = url;
        link.addEventListener('click', () => BrowserOpenURL(url));
        list.append(link);
    }
    const message = make('p', 'message');
    message.setAttribute('role', 'status');

    const close = button('primary', 'Close');
    const copy = button('plain', 'Copy details');
    copy.addEventListener('click', async () => {
        message.textContent = await ClipboardSetText(details) ? 'Copied.' : 'Not copied.';
    });
    const footer = make('div', 'footer');
    const {checkForUpdate} = options;
    if (checkForUpdate) {
        const check = button('plain', 'Check for updates');
        check.addEventListener('click', async () => {
            message.textContent = 'Checking…';
            message.textContent = await checkForUpdate();
        });
        footer.append(check);
    }
    footer.append(copy, close);

    const box = make('div', 'box');
    box.append(icon, make('h1', '', 'FlexCmd'), make('p', 'tagline', 'Flexible Cmd'),
        make('p', 'version', details), ...badge(options.typed), list,
        make('p', 'credits', 'Free software under the Apache License 2.0.\nBuilt with Go, Wails, xterm.js and the VT323 font.'),
        message, footer);
    overlay.append(box);

    const finish = () => {
        overlay.remove();
        before?.focus();
    };
    close.addEventListener('click', finish);
    overlay.addEventListener('keydown', event => {
        const stops = Array.from(overlay.querySelectorAll('button'));
        const at = stops.indexOf(document.activeElement as HTMLButtonElement);
        if (event.key === 'Escape') finish();
        else if (event.key === 'Tab') stops[(at + (event.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
        else return;
        event.preventDefault();
        event.stopPropagation();
    });
    // A click on the shade closes it, and one elsewhere keeps the keyboard here.
    overlay.addEventListener('mousedown', event => {
        if (event.target === overlay) finish();
        else if (!(event.target as Element).closest('button')) event.preventDefault();
    });
    document.body.append(overlay);
    close.focus();
}

// The window: arranges the panes and handles focus, zoom and shortcut keys.

import '@xterm/xterm/css/xterm.css';
import './style.css';

import {AdminAI, EnablePopouts, CheckForUpdate, CancelUpdate, CountTyped, ExportSettings, ImportSettings, LoadLayouts, SaveLayouts, Statistics, SystemStats, TutorialSeen, Wallpaper, History, InstallUpdate, UpdatesAvailable, Version,
    CloseAsked, DefaultSettings, HasClosePassword, LoadSession, Preferences, RememberColour, RememberCRT, RememberEffect, RememberLabelPosition, RememberShell, RememberSlideSeconds,
    SaveSession, SaveSettings, StartAsAdministrator,
} from '../wailsjs/go/app/App';
import {WindowSetAlwaysOnTop, EventsOn, WindowFullscreen, WindowIsFullscreen, WindowUnfullscreen} from '../wailsjs/runtime/runtime';
import {arrange, heir, neighbour, panes as layoutPanes, remove, resize, split, type Rect, type Side, type Split} from './layout';
import {matches, parse, type Chord} from './keys';
import {aiOn, host, Pane, type Action, type PaneLook, type Position, type Shell} from './pane';
import {actions, settingsDialog} from './settingsDialog';
import {commandPalette} from './palette';
import type {Command} from './paletteSearch';
import {applyColour, presets, swatch} from './theme';
import {historyDialog} from './historyDialog';
import {showAbout} from './about';
import {ask, confirmQuit, confirmRestart} from './password';
import {popOut, type Popout} from './popout';
import * as session from './session';
import {after, freeNumber, holding, MAX_TAB_NAME, MAX_TABS, move as reorder, numbered, tabName, type Tab} from './tabs';
import {TabStrip} from './tabStrip';
import {choices as slideTimes, duration, MAX_SECONDS, MIN_SECONDS, seconds, Slideshow} from './slideshow';
import * as layouts from './layouts';
import {others, shared} from './broadcast';
import {cramped} from './cramped';
import {StatusBar} from './status';
import {downloading, items, plainNotes} from './statusText';
import {tutorial} from './tutorial';
import {tip, watchTips} from './tooltip';
import {remember} from './suggest';
import {button, toast} from './ui';
import {titleBar} from './titlebar';
import {closePopover, make, menu, openMenu, openPicker} from './ui';
import type {settings as models} from '../wailsjs/go/models';

const MIN_WIDTH = 220;
const MIN_HEIGHT = 100;
const STEP = 40; // pixels a key resizes a pane by

const workspace = document.getElementById('workspace')!;
const panes = new Map<number, Pane>();
const ownWindows = await EnablePopouts(); // panes move to windows without an address bar
const dividers = new Map<Split, HTMLElement>();
// Panes in windows of their own, in no layout; home is the tab each came from.
const popped = new Map<number, {popout: Popout; home: Tab}>();
let tabs: Tab[] = [];
let tab: Tab; // the one showing
let nextPane = 0;
let rects = new Map<number, Rect>(); // of the tab showing
const slideshow = new Slideshow(() => advance());

// What the status bars show.
let stats = {cpu: -1, gpu: -1, memoryFree: 0, memoryTotal: 0, uptime: 0};
let typedHere = 0; // since FlexCmd started
let typedEver = 0;
const windowBar = new StatusBar();
windowBar.element.id = 'statusbar';
document.body.append(windowBar.element);

// Typing into all terminals. It is never on at the start.
let broadcasting = false;
const broadcastSign = button('broadcast-sign', 'Typing into all terminals · Stop');
broadcastSign.hidden = true;
broadcastSign.addEventListener('mousedown', event => event.preventDefault());
broadcastSign.addEventListener('click', () => toggleBroadcast());
document.body.append(broadcastSign);

watchTips(document);
// 0.27.0 kept the all-time count here; it is handed over once.
await CountTyped(Number(localStorage.getItem('recli.typed')) || 0);
localStorage.removeItem('recli.typed');
typedEver = (await Statistics()).typed;
const {settings, problem, admin, startShell, openFolder, home, windowsBuild, shells} = await Preferences();
host.admin = admin;
if (admin) host.adminAI = await AdminAI();
host.windowsBuild = windowsBuild;
host.shells = shells as Shell[];
const layoutsButton = button('layouts');
menu(layoutsButton, layoutChoices, value => chooseLayout(value).catch(report));
const slidesButton = button('slides');
menu(slidesButton, slideChoices, value => chooseSlides(value).catch(report));
const tabStrip = new TabStrip({
    select: at => switchTab(tabs[at]),
    close: at => closeTab(tabs[at]).catch(report),
    rename: at => renameTab(tabs[at]).catch(report),
    add: () => newTab(),
    move: (from, to) => moveTab(from, to),
    menu: (at, anchor) => tabMenu(tabs[at], anchor),
});
const offerUpdate = titleBar(admin ? 'FlexCmd (Administrator)' : 'FlexCmd', tabStrip.element, [slidesButton, layoutsButton], () => openHistory(),
    () => openSettings().catch(report), () => installUpdate().catch(report), () => about(),
    admin ? undefined : () => restartAsAdministrator());

const [version, updatable] = await Promise.all([Version(), UpdatesAvailable()]);
let newer: {version: string; notes: string} | undefined;

// findUpdate looks for a newer release and says what it found.
async function findUpdate(): Promise<string> {
    if (!updatable) return 'This build has no place to get updates from.';
    const found = await CheckForUpdate();
    newer = found.version ? found : undefined;
    offerUpdate(found.version);
    return found.version ? `Version ${found.version} is available: use the button in the title bar.` : 'FlexCmd is up to date.';
}

async function installUpdate() {
    if (!newer || settingsOpen || document.querySelector('.quit')) return;
    const locked = await HasClosePassword();
    saveSession();
    await ask({
        title: `Install FlexCmd ${newer.version}?`,
        text: `${plainNotes(newer.notes) ? `${plainNotes(newer.notes)}\n\n` : ''}FlexCmd will close and what runs in its panes will end. ` +
            'The new version then takes its place.',
        action: 'Download and install',
        fields: locked ? ['Password'] : [],
        working: 'Downloading…',
        submit: async ([password = ''], progress) => {
            const stop = EventsOn('update-progress', (done: number, total: number) => progress(...downloading(done, total)));
            try {
                return await InstallUpdate(password) ? '' : 'Wrong password.';
            } finally {
                stop();
            }
        },
        abandon: () => CancelUpdate().catch(report),
    });
    focusCurrent();
}
let effect = settings.effect;

// Problems go in a bar, as shell output would wipe a message in the terminal.
const notice = document.getElementById('notice')!;
// They stack, one above another, just over the status bar; a click dismisses one.
function report(message: unknown) {
    const text = `${message} (click to dismiss)`;
    if (Array.from(notice.children).some(child => child.textContent === text)) return; // already said
    const line = document.createElement('div');
    line.textContent = text;
    notice.append(line);
    notice.hidden = false;
}
notice.addEventListener('click', event => {
    const line = (event.target as Element).closest('#notice > div');
    if (line) line.remove();
    notice.hidden = notice.children.length === 0;
    focusCurrent();
});

function toggleEffect() {
    effect = !effect;
    document.body.classList.toggle('retro', effect);
    for (const pane of panes.values()) pane.setEffect(effect);
    RememberEffect(effect).catch(report);
}

// Like the retro effect, the CRT screen covers the whole window.
function showCRT(on: boolean) {
    settings.crt = on;
    document.body.classList.toggle('crt', on);
    // Its margins change how many characters fit.
    for (const pane of panes.values()) pane.refit();
}

function toggleCRT() {
    showCRT(!settings.crt);
    RememberCRT(settings.crt).catch(report);
}

// The last shell, colour and label position chosen are used at the next launch.
// Settings that act on the window as a whole.
// showWallpaper puts the chosen picture behind the panes. The page is handed a
// short address for it, which windows of their own copy with the other styles.
let wallpaper = '';
async function showWallpaper() {
    let address = '';
    try {
        const data = await Wallpaper();
        if (data) address = URL.createObjectURL(await (await fetch(data)).blob());
    } catch (error) {
        report(error);
    }
    const root = document.documentElement.style;
    root.setProperty('--wallpaper', address ? `url("${address}")` : 'none');
    root.setProperty('--wallpaper-strength', `${settings.wallpaperOpacity}%`);
    document.body.classList.toggle('wallpaper', address !== '');
    if (wallpaper) URL.revokeObjectURL(wallpaper);
    wallpaper = address;
}

function showLook() {
    document.documentElement.style.setProperty('--padding', `${settings.padding}px`);
    document.body.classList.toggle('no-scrollbar', !settings.scrollbar);
}

function createPane(look: PaneLook): Pane {
    const id = ++nextPane;
    const pane = new Pane(id, look, settings, {
        action: action => run(action, id),
        input: data => broadcast(id, data),
        broadcasting: () => broadcasting,
        toggleBroadcast,
        typed: () => {
            typedHere++;
            typedEver++;
            CountTyped(1).catch(console.warn);
            showStatus();
        },
        shell: chosen => RememberShell(chosen).catch(report),
        openAsAdministrator: chosen => StartAsAdministrator(chosen).catch(report),
        colour: chosen => RememberColour(chosen).catch(report),
        labelPosition: chosen => RememberLabelPosition(chosen).catch(report),
        toggleEffect,
        toggleCRT,
        openSettings: () => openSettings().catch(report),
    });
    pane.setEffect(effect);
    pane.element.addEventListener('focusin', () => setFocus(id));
    pane.element.addEventListener('mousedown', () => setFocus(id));
    panes.set(id, pane);
    workspace.append(pane.element);
    return pane;
}

function position(element: HTMLElement, rect: Rect) {
    Object.assign(element.style, {
        left: `${rect.x}px`,
        top: `${rect.y}px`,
        width: `${rect.width}px`,
        height: `${rect.height}px`,
    });
}

function toggleBroadcast() {
    broadcasting = !broadcasting;
    broadcastSign.hidden = !broadcasting;
    document.body.classList.toggle('broadcasting', broadcasting);
}

function broadcast(from: number, data: string) {
    const text = broadcasting ? shared(data) : '';
    // Only the tab showing: what is typed must not go where it cannot be seen.
    if (!text || holding(tabs, from) !== tab) return;
    for (const id of others(from, layoutPanes(tab.root), pane => popped.has(pane), tab.zoomed)) panes.get(id)!.receive(text);
}

const busy = () => settingsOpen || document.querySelector('.quit') !== null;
const focusCurrent = () => panes.get(tab.focused)?.focus();
const workArea = () => ({x: 0, y: 0, width: workspace.clientWidth, height: workspace.clientHeight});

function switchTab(next: Tab) {
    if (busy() || !next) return;
    if (next === tab) {
        focusCurrent();
        return;
    }
    closePopover();
    tab = next;
    render();
    focusCurrent();
    slideshow.restart();
    // Full screen has no title bar to say which tab this is.
    const pane = panes.get(tab.focused);
    if (pane && document.body.classList.contains('fullscreen')) toast(tabName(tab), pane.element);
}

// newTab opens one pane like the focused one, in a tab of its own.
function newTab() {
    if (busy()) return;
    const source = panes.get(tab.focused)!;
    if (tabs.length >= MAX_TABS) {
        toast(`There is room for ${MAX_TABS} tabs`, source.element);
        return;
    }
    closePopover();
    const {shell, colour, labelPosition} = source;
    const pane = createPane({shell, colour, labelPosition});
    const added: Tab = {name: '', colour: '', number: freeNumber(tabs), root: {pane: pane.id}, focused: pane.id, zoomed: 0};
    tabs.push(added);
    tab = added;
    render();
    pane.open();
    pane.focus();
    slideshow.restart();
}

// moveTab changes the order of the tabs, which the slideshow follows.
function moveTab(from: number, to: number) {
    if (busy()) return;
    reorder(tabs, from, to);
    render();
}

// What a tab can be coloured: the panes' colours, and a few more.
const tabColours: [string, string][] = [
    ...Object.entries(presets).map(([value, preset]): [string, string] => [swatch(value), preset.name]),
    ['#33d6ff', 'Cyan'], ['#4d7cff', 'Blue'], ['#b56cff', 'Purple'], ['#ff55c8', 'Pink'], ['#ff5555', 'Red'],
];

function colourTab(of: Tab, colour: string) {
    of.colour = colour;
    render();
}

// tabMenu offers what can be done to one tab.
function tabMenu(of: Tab, anchor: HTMLElement) {
    if (busy() || !of) return;
    const dot = (colour: string) => {
        const icon = make('span', 'icon dot');
        icon.style.setProperty('--swatch', colour);
        return icon;
    };
    const own = of.colour !== '' && !tabColours.some(([colour]) => colour === of.colour);
    openMenu(anchor, [
        {value: '', label: 'No colour', checked: of.colour === ''},
        ...tabColours.map(([value, label]) => ({value, label, icon: dot(value), checked: value === of.colour})),
        {value: 'custom', label: 'Other colour…', checked: own},
        {value: 'rename', label: 'Rename…', separated: true},
    ], value => {
        if (value === 'rename') {
            renameTab(of).catch(report);
        } else if (value === 'custom') {
            openPicker(anchor, of.colour || swatch(settings.colour), colour => colourTab(of, colour), focusCurrent);
        } else {
            colourTab(of, value);
        }
    }, focusCurrent);
}

// dropTab forgets a tab whose panes are gone or going. Those in windows of their
// own stay there, and merge into whatever is showing.
function dropTab(gone: Tab) {
    const at = tabs.indexOf(gone);
    tabs.splice(at, 1);
    if (tab === gone) tab = tabs[Math.min(at, tabs.length - 1)];
    if (tabs.length < 2) stopSlideshow();
}

async function closeTab(gone: Tab) {
    if (busy() || !gone) return;
    if (tabs.length === 1) {
        toast('The only tab cannot be closed', panes.get(tab.focused)!.element);
        return;
    }
    if (settings.confirmClose && layoutPanes(gone.root).some(id => panes.get(id)!.running)) {
        const sure = await ask({
            title: `Close “${tabName(gone)}”?`, text: 'What is running in its panes will end.',
            action: 'Close tab', fields: [], submit: async () => '',
        });
        // Its panes may all have closed meanwhile.
        if (!sure || !tabs.includes(gone) || tabs.length === 1) {
            focusCurrent();
            return;
        }
    }
    const ids = layoutPanes(gone.root);
    dropTab(gone);
    for (const id of ids) {
        panes.get(id)!.dispose();
        panes.delete(id);
    }
    render();
    focusCurrent();
}

async function renameTab(renamed: Tab) {
    if (busy() || !renamed) return;
    await ask({
        title: `Rename “${tabName(renamed)}”`, text: 'Leave it empty to number the tab.',
        action: 'Rename', fields: ['Name'], plain: true, values: [tabName(renamed)],
        submit: async ([typed]) => {
            const name = typed.trim().slice(0, MAX_TAB_NAME);
            // "Tab 2" left as it was is still a numbered tab.
            renamed.name = name === `Tab ${renamed.number}` ? '' : name;
            return '';
        },
    });
    render();
    focusCurrent();
}

// The slideshow is for showing, not for working: any key but those that change
// tab, or a click on a terminal, ends it.
function advance() {
    // Not while something is being asked or chosen.
    if (busy() || document.querySelector('.popover')) return;
    switchTab(after(tabs, tab, 1));
}

function showSlideshow() {
    slidesButton.classList.toggle('running', slideshow.running);
    tip(slidesButton, slideshow.running ? 'Slideshow is running' : 'Slideshow of the tabs', settings.keys.slideshow);
}

function startSlideshow() {
    const pane = panes.get(tab.focused)!;
    if (tabs.length < 2) {
        toast('Open a second tab to start a slideshow', pane.element);
        return;
    }
    slideshow.start(settings.slideSeconds);
    showSlideshow();
    focusCurrent();
    toast(`Slideshow every ${duration(settings.slideSeconds)}. Press a key to stop.`, pane.element);
}

function stopSlideshow() {
    if (!slideshow.running) return;
    slideshow.stop();
    showSlideshow();
    const pane = panes.get(tab.focused);
    if (pane) toast('Slideshow stopped', pane.element);
}

function toggleSlideshow() {
    if (slideshow.running) stopSlideshow();
    else if (!busy()) startSlideshow();
}

function slideChoices() {
    const set = settings.slideSeconds;
    const times = slideTimes.includes(set) ? slideTimes : [...slideTimes, set].sort((a, b) => a - b);
    return [
        {value: 'toggle', label: slideshow.running ? 'Stop slideshow' : 'Start slideshow'},
        ...times.map((time, i) => ({value: String(time), label: `Every ${duration(time)}`, checked: time === set, separated: i === 0})),
        {value: 'custom', label: 'Other time…'},
    ];
}

// chooseSlides starts or stops it; choosing a time also starts it.
async function chooseSlides(value: string) {
    if (busy()) return;
    if (value === 'toggle') {
        toggleSlideshow();
        return;
    }
    let chosen = Number(value);
    if (value === 'custom') {
        const done = await ask({
            title: 'Slideshow time', text: `Seconds each tab is shown, from ${MIN_SECONDS} to ${MAX_SECONDS}.`,
            action: 'Start', fields: ['Seconds'], plain: true,
            submit: async ([typed]) => {
                const read = seconds(typed);
                if (read === undefined) return `A whole number from ${MIN_SECONDS} to ${MAX_SECONDS}.`;
                chosen = read;
                return '';
            },
        });
        if (!done) {
            focusCurrent();
            return;
        }
    }
    settings.slideSeconds = chosen;
    RememberSlideSeconds(chosen).catch(report);
    startSlideshow();
}

// The layouts saved under a name, as last read.
let saved: layouts.Layout[] = layouts.parse(await LoadLayouts());

function layoutChoices() {
    return [
        ...saved.map(({name}) => ({value: `open:${name}`, label: name})),
        {value: 'save', label: 'Save this layout…', separated: saved.length > 0},
        ...saved.map(({name}, i) => ({value: `delete:${name}`, label: `Delete “${name}”…`, separated: i === 0})),
    ];
}

async function chooseLayout(value: string) {
    if (settingsOpen || document.querySelector('.quit')) return;
    // Another window may have changed them.
    saved = layouts.parse(await LoadLayouts());
    if (value === 'save') {
        await saveLayout();
        return;
    }
    const name = value.slice(value.indexOf(':') + 1);
    const found = saved.find(kept => kept.name === name);
    if (!found) return;
    if (value.startsWith('delete:')) {
        const sure = await ask({
            title: 'Delete layout?', text: `“${name}” will be forgotten.`, action: 'Delete', fields: [], submit: async () => '',
        });
        if (!sure) return;
        saved = layouts.without(saved, name);
        await SaveLayouts(JSON.stringify(saved));
        return;
    }
    const count = session.saved(found.layout).length;
    const wanted = await ask({
        title: `Open “${name}”?`,
        text: `${count === 1 ? '1 pane' : `${count} panes`}, in place of the ones ${tabs.length > 1 ? 'in this tab' : 'open now'}. ` +
            'What is running in those will end.',
        action: 'Open', fields: [], submit: async () => '',
    });
    if (wanted) openLayout(found.layout);
}

// currentLayout is how a tab is split now, its panes in other windows included.
function currentLayout(of = tab): session.SavedNode {
    let layout = session.save(of.root, id => panes.get(id)!.state());
    // Panes in other windows are restored into the main one.
    for (const [id, {home}] of popped) {
        // One whose tab has been closed goes with the tab showing.
        if ((tabs.includes(home) ? home : tab) !== of) continue;
        layout = {direction: 'row', ratio: 0.5, first: layout, second: {pane: panes.get(id)!.state()}};
    }
    return layout;
}

async function saveLayout() {
    await ask({
        title: 'Save this layout', text: 'The panes of this tab, their labels, colours and folders. One of the same name is replaced.',
        action: 'Save', fields: ['Name'], plain: true,
        submit: async ([typed]) => {
            const name = typed.trim().slice(0, layouts.MAX_NAME);
            if (!name) return 'Give it a name.';
            const next = layouts.put(saved, name, currentLayout());
            if (!next) return `There is room for ${layouts.MAX_LAYOUTS}. Delete one first.`;
            await SaveLayouts(JSON.stringify(next));
            saved = next;
            return '';
        },
    });
}

// openLayout closes the panes of the tab and builds the saved ones in their place.
function openLayout(layout: session.SavedNode) {
    closePopover();
    const into = tab;
    for (const [id, {home}] of [...popped]) if (home === into) bringBack(id);
    for (const id of layoutPanes(into.root)) {
        panes.get(id)!.dispose();
        panes.delete(id);
    }
    into.zoomed = 0;
    into.root = restorePanes(layout);
    into.focused = layoutPanes(into.root)[0];
    render();
    for (const id of layoutPanes(into.root)) panes.get(id)!.open();
    focusCurrent();
}

function restorePanes(layout: session.SavedNode): Tab['root'] {
    return session.restore(layout, kept => {
        const pane = createPane(kept);
        pane.restore(kept);
        return pane.id;
    });
}

function showStatus() {
    const mode = settings.statusBar;
    const read = (typed: number, folder: string) => ({...stats, now: new Date(), typed, folder, version});
    document.body.classList.toggle('statusbar-on', mode === 'window');
    windowBar.show(settings.statusAlign, mode === 'window'
        ? items(settings, {...read(typedHere, panes.get(tab.focused)?.currentFolder ?? ''), typedEver}) : undefined);
    for (const pane of panes.values()) {
        pane.status.show(settings.statusAlign, mode === 'pane' ? items(settings, read(pane.typed, pane.currentFolder)) : undefined);
    }
}

// Once a second for the clock; the computer is asked every other time.
let ticks = 0;
let asking = false;
async function tick() {
    if (settings.statusBar === 'off' || asking) return;
    const {statusCPU, statusGPU, statusMemory, statusUptime} = settings;
    if ((statusCPU || statusGPU || statusMemory || statusUptime) && ticks++ % 2 === 0) {
        asking = true;
        stats = await SystemStats(statusGPU).catch(() => stats);
        asking = false;
    }
    showStatus();
}

function render() {
    showStatus(); // before the panes are measured: a bar takes some of their room
    const area = workArea();
    const layout = arrange(tab.root, area);
    rects = layout.rects;
    tabStrip.show(tabs, tabs.map(tabName), tabs.indexOf(tab), settings.keys);

    // Panes of other tabs are laid out too, out of sight, so that their
    // terminals keep a size to print into. Those in their own windows are in none.
    for (const each of tabs) {
        const away = each !== tab;
        for (const [id, rect] of away ? arrange(each.root, area).rects : rects) {
            const pane = panes.get(id)!;
            pane.element.hidden = each.zoomed !== 0 && each.zoomed !== id;
            pane.element.inert = away;
            pane.element.classList.toggle('away', away);
            pane.element.classList.toggle('focused', !away && id === each.focused);
            position(pane.element, each.zoomed === id ? area : rect);
        }
    }

    // Reuse divider elements, so one being dragged is not replaced.
    const stale = new Set(dividers.keys());
    for (const {split: node, rect, area} of layout.dividers) {
        stale.delete(node);
        const element = dividers.get(node) ?? createDivider(node);
        element.dataset.area = JSON.stringify(area);
        element.hidden = tab.zoomed !== 0;
        position(element, rect);
    }
    for (const node of stale) {
        dividers.get(node)!.remove();
        dividers.delete(node);
    }
}

function createDivider(node: Split): HTMLElement {
    const element = document.createElement('div');
    element.className = `divider ${node.direction}`;
    element.addEventListener('pointerdown', event => {
        element.setPointerCapture(event.pointerId);
        event.preventDefault();
    });
    element.addEventListener('pointermove', event => {
        if (!element.hasPointerCapture(event.pointerId)) return;
        const area: Rect = JSON.parse(element.dataset.area!);
        const bounds = workspace.getBoundingClientRect();
        const row = node.direction === 'row';
        const size = row ? area.width : area.height;
        const offset = row ? event.clientX - bounds.left - area.x : event.clientY - bounds.top - area.y;
        const edge = Math.min(0.5, (row ? MIN_WIDTH : MIN_HEIGHT) / size);
        node.ratio = Math.min(1 - edge, Math.max(edge, offset / size));
        render();
    });
    dividers.set(node, element);
    workspace.append(element);
    return element;
}

function setFocus(id: number) {
    if (id === tab.focused || holding(tabs, id) !== tab) return;
    tab.focused = id;
    render();
}

function focusPane(id: number) {
    setFocus(id);
    panes.get(id)?.focus();
}

async function splitPane(id: number, direction: 'row' | 'column', copy = false) {
    if (settingsOpen || document.querySelector('.quit')) return;
    const into = tab;
    into.zoomed = 0;
    render();
    const rect = rects.get(id)!;
    const row = direction === 'row';
    const source = panes.get(id)!;
    // Refuse when the halves would be too small to use.
    if ((row ? rect.width / 2 : rect.height / 2) < (row ? MIN_WIDTH : MIN_HEIGHT)) {
        toast('No room to split: the new terminal would be too small to type in', source.element);
        return;
    }
    // Ask when it would be possible, but cramped. The halves share a divider.
    const {cols, rows} = source.roomFor(row ? (rect.width - 4) / 2 : rect.width, row ? rect.height : (rect.height - 4) / 2);
    if (cramped(cols, rows)) {
        const wanted = await ask({
            title: 'Small terminal',
            text: `The new terminal would be only ${cols} columns by ${rows} rows, with little room to type.`,
            action: 'Split anyway', fields: [], ready: true, submit: async () => '',
        });
        if (!wanted || tab !== into || holding(tabs, id) !== into) return; // it may have closed meanwhile
    }
    const {shell, colour, labelPosition} = source;
    const pane = createPane({shell, colour, labelPosition});
    if (copy) pane.restore(source.state());
    into.root = split(into.root, id, direction, pane.id);
    into.focused = pane.id;
    render();
    pane.open();
    pane.focus();
}

// duplicate opens another terminal like this one: the same shell, folder, colour
// and labels. What runs in the first, and what it has printed, stay with it.
async function duplicate(id: number, ownWindow: boolean) {
    if (settingsOpen || document.querySelector('.quit') || holding(tabs, id) !== tab) return;
    tab.zoomed = 0;
    render();
    const rect = rects.get(id)!;
    const direction = rect.width / 2 >= MIN_WIDTH ? 'row' : 'column';
    if (!ownWindow) {
        await splitPane(id, direction, true);
        return;
    }
    // It passes through the tab, where it takes no room that it needs to keep.
    const source = panes.get(id)!;
    const {shell, colour, labelPosition} = source;
    const pane = createPane({shell, colour, labelPosition});
    pane.restore(source.state());
    tab.root = split(tab.root, id, direction, pane.id);
    render();
    pane.open();
    sendOut(pane.id, rect);
}

// sendOut moves a pane to a window of its own. Its shell carries on untouched.
// The window is about the size of the pane, or of size if that is given.
function sendOut(id: number, size?: Rect) {
    const pane = panes.get(id)!;
    const home = holding(tabs, id);
    if (home !== tab) return;
    if (layoutPanes(home.root).length === 1) {
        toast('The only pane here cannot move out', pane.element);
        return;
    }
    home.zoomed = 0;
    render();
    const rect = size ?? rects.get(id)!;
    const next = id === home.focused ? heir(home.root, id)! : home.focused;
    Object.assign(pane.element.style, {left: '0', top: '0', width: '100%', height: '100%'});
    pane.hold();
    const popout = popOut(pane.element, {
        id,
        own: ownWindows,
        title: `FlexCmd: ${pane.title()}`,
        width: Math.max(rect.width, 640),
        height: Math.max(rect.height, 400),
        keydown: event => popoutShortcut(id, event),
        resized: () => pane.refit(),
        returned: () => bringBack(id),
    });
    if (!popout) {
        pane.attach();
        render();
        report('A new window could not be opened');
        return;
    }
    popped.set(id, {popout, home});
    home.root = remove(home.root, id)!;
    home.focused = next;
    render();
    pane.element.classList.add('focused');
    pane.setPopped(true);
    // The terminal measures its characters, so the font must be in first.
    popout.window.document.fonts.load(`${settings.fontSize}px "${settings.font}"`)
        .catch(console.error)
        .then(() => popout.laidOut)
        .then(() => {
            if (popped.get(id)?.popout !== popout) return;
            pane.attach();
            pane.focus();
        });
}

// bringBack merges a pane into its tab again, beside the focused one, and shows
// that tab unless told not to.
function bringBack(id: number, show = true) {
    const out = popped.get(id);
    const pane = panes.get(id);
    if (!out || !pane) return;
    const into = tabs.includes(out.home) ? out.home : tab;
    popped.delete(id);
    closePopover();
    pane.setPopped(false);
    workspace.append(pane.element);
    out.popout.close();
    into.zoomed = 0;
    const beside = arrange(into.root, workArea()).rects.get(into.focused)!; // from before this pane rejoins
    into.root = split(into.root, into.focused, beside.width / 2 >= MIN_WIDTH ? 'row' : 'column', id);
    into.focused = id;
    if (show && into !== tab) {
        tab = into;
        slideshow.restart();
    }
    render();
    pane.attach();
    if (into === tab) pane.focus();
}

// In a window of its own a pane has only these keys.
function popoutShortcut(id: number, event: KeyboardEvent) {
    // The terminal would take Alt+F4 for the shell; here it closes the window,
    // which merges the pane back.
    if (event.altKey && event.key === 'F4') {
        event.preventDefault();
        event.stopPropagation();
        bringBack(id);
        return;
    }
    const target = event.target as Element;
    if (target.closest('.popover, .panel, input[type="text"], input:not([type])')) return;
    const action = (['close', 'rename', 'popout', 'fontBigger', 'fontSmaller', 'fontReset', 'find'] as const).find(name => {
        const chord = parse(settings.keys[name] ?? '');
        return chord && matches(chord, event);
    });
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    const pane = panes.get(id);
    if (action === 'find') pane?.find();
    else if (action === 'rename') pane?.rename();
    else if (action === 'close' || action === 'popout') run(action, id);
    else pane?.zoomText({fontBigger: 1, fontSmaller: -1, fontReset: 0}[action]);
}

// closePane asks first when that would end a running shell.
async function closePane(id: number) {
    const pane = panes.get(id);
    if (!pane) return;
    // Closing the last pane closes the window; its password question is enough.
    const locked = panes.size === 1 && await HasClosePassword();
    if (settings.confirmClose && pane.running && !locked) {
        const answer = await pane.ask('Close this pane? What is running in it will end.', ['Close pane', 'Cancel'], 1);
        if (answer !== 'Close pane') return;
    }
    removePane(id);
}

async function shellExited(pane: Pane) {
    pane.running = false;
    // If the window may not be closed after all, the pane gets a new shell.
    const closeOrRestart = async () => {
        if (!await removePane(pane.id)) pane.start();
    };
    if (settings.closeOnExit === 'close') {
        await closeOrRestart();
        return;
    }
    if (settings.closeOnExit === 'keep') {
        // What the shell printed stays to be read.
        pane.notice('The shell has ended. Close this pane, or choose a shell from its icon to start again.');
        return;
    }
    // The question must be visible.
    const home = holding(tabs, pane.id);
    if (home && home.zoomed !== 0 && home.zoomed !== pane.id) {
        home.zoomed = 0;
        render();
    }
    const answer = await pane.ask('The shell has ended.', ['Close pane', 'Restart shell'], 0);
    if (answer === 'Close pane') await closeOrRestart();
    else if (answer === 'Restart shell') pane.start();
}

// removePane returns false if the pane stays, because the window may not close.
async function removePane(id: number): Promise<boolean> {
    const out = popped.get(id);
    if (out) {
        popped.delete(id);
        panes.get(id)!.dispose();
        panes.delete(id);
        out.popout.close();
        return true;
    }
    const pane = panes.get(id);
    const home = holding(tabs, id);
    if (!pane || !home) return true;
    if (layoutPanes(home.root).length === 1) {
        // A tab lasts as long as it has a pane anywhere, and the window as long
        // as there is one at all.
        const back = [...popped].find(([, kept]) => kept.home === home)?.[0]
            ?? (tabs.length === 1 ? popped.keys().next().value : undefined);
        if (back !== undefined) {
            bringBack(back, false);
        } else if (tabs.length === 1) {
            return confirmQuit(); // closing the last pane closes the window
        } else {
            dropTab(home);
            pane.dispose();
            panes.delete(id);
            render();
            focusCurrent();
            return true;
        }
    }
    const next = id === home.focused ? heir(home.root, id) : home.focused;
    const rest = remove(home.root, id);
    pane.dispose();
    panes.delete(id);
    home.root = rest!;
    if (home.zoomed === id) home.zoomed = 0;
    home.focused = next!;
    render();
    if (home === tab) focusCurrent();
    return true;
}

function run(action: Action, id: number) {
    switch (action) {
        case 'splitRight':
            if (!popped.has(id)) splitPane(id, 'row').catch(report);
            break;
        case 'splitDown':
            if (!popped.has(id)) splitPane(id, 'column').catch(report);
            break;
        case 'duplicate':
        case 'duplicateOut':
            duplicate(id, action === 'duplicateOut').catch(report);
            break;
        case 'popout':
            if (popped.has(id)) bringBack(id);
            else sendOut(id);
            break;
        case 'zoom':
            if (holding(tabs, id) !== tab) break;
            tab.zoomed = tab.zoomed === id || layoutPanes(tab.root).length === 1 ? 0 : id;
            tab.focused = id;
            render();
            panes.get(id)!.focus();
            break;
        case 'close':
            closePane(id);
            break;
    }
}

function move(side: Side) {
    const next = neighbour(rects, tab.focused, side);
    if (next === undefined) return;
    tab.zoomed = 0;
    focusPane(next);
}

// grow changes the size of the focused pane by one step, as dragging does.
function grow(direction: 'row' | 'column', sign: number) {
    const pane = panes.get(tab.focused);
    if (!pane || tab.zoomed !== 0) return;
    if (resize(tab.root, tab.focused, direction, sign * STEP, workArea(), direction === 'row' ? MIN_WIDTH : MIN_HEIGHT)) {
        render();
    } else {
        toast(`No terminal ${direction === 'row' ? 'beside' : 'above or below'} this one`, pane.element);
    }
}

let settingsOpen = false;

// A check the user asked for, so a failure is said.
const checkByHand = () => findUpdate().catch(error => `Could not check: ${String(error).replace(/^Error: /, '')}`);

function about() {
    showAbout({version, windowsBuild, admin, typed: typedEver, checkForUpdate: updatable ? checkByHand : undefined});
}

// The layout is saved first, to be there at the next ordinary start.
function restartAsAdministrator() {
    if (settingsOpen || document.querySelector('.quit') || !panes.has(tab.focused)) return;
    confirmRestart(panes.get(tab.focused)!.shell, saveSession).catch(report);
}

// Everything that can be done, for the palette: what has a key, and what is
// otherwise reached through a menu.
function paletteCommands(): Command[] {
    const pane = panes.get(tab.focused)!;
    const list: Command[] = actions.filter(([action]) => action !== 'palette')
        .map(([action, name]) => ({name, keys: settings.keys[action], run: commands[action]}));
    const add = (name: string, run: () => void) => list.push({name, run});
    add('Settings', () => openSettings().catch(report));
    add('Export settings and layouts…', () => exportSettings().then(said => said && toast(said, pane.element)).catch(report));
    add('Import settings and layouts…', () => importSettings().catch(report));
    for (const {name} of saved) add(`Open layout: ${name}`, () => chooseLayout(`open:${name}`).catch(report));
    add('Save this layout…', () => chooseLayout('save').catch(report));
    add('Rename tab…', () => renameTab(tab).catch(report));
    // Only tabs that show have anywhere to open the list by.
    const anchor = tabStrip.nameOf(tabs.indexOf(tab));
    if (anchor) add('Tab colour…', () => tabMenu(tab, anchor));
    for (const each of tabs) if (each !== tab) add(`Go to tab: ${tabName(each)}`, () => switchTab(each));
    const at = tabs.indexOf(tab);
    if (at > 0) add('Move tab left', () => moveTab(at, at - 1));
    if (at < tabs.length - 1) add('Move tab right', () => moveTab(at, at + 1));
    for (const [value, preset] of Object.entries(presets)) {
        add(`Colour: ${preset.name}`, () => {
            pane.chooseColour(value);
            pane.focus();
        });
    }
    add(`Retro effect: turn ${effect ? 'off' : 'on'}`, toggleEffect);
    add(`CRT screen: turn ${settings.crt ? 'off' : 'on'}`, toggleCRT);
    if (aiOn(settings)) add(`Ask ${settings.aiName}`, () => pane.askAI());
    if (!admin) {
        add('Open an administrator window', () => StartAsAdministrator(pane.shell).catch(report));
        add('Restart as administrator…', restartAsAdministrator);
    }
    if (newer) add(`Install FlexCmd ${newer.version}`, () => installUpdate().catch(report));
    add('Show the tutorial', showTutorial);
    add('About FlexCmd', about);
    return list;
}

function openPalette() {
    if (settingsOpen || document.querySelector('.quit') || !panes.has(tab.focused)) return;
    // Another window may have saved layouts since.
    LoadLayouts().then(kept => {
        if (settingsOpen) return;
        saved = layouts.parse(kept);
        settingsOpen = true;
        commandPalette(paletteCommands(), () => {
            settingsOpen = false;
            focusCurrent();
        });
    }).catch(report);
}

function openHistory() {
    if (settingsOpen || document.querySelector('.quit')) return;
    settingsOpen = true;
    historyDialog({
        recording: settings.history,
        closed: () => {
            settingsOpen = false;
            focusCurrent();
        },
    });
}

async function openSettings() {
    if (settingsOpen || document.querySelector('.quit')) return;
    settingsOpen = true;
    closePopover();
    // Read again, so edits made to the file by hand show up.
    const {settings: current, problem} = await Preferences();
    settingsDialog({
        current,
        statistics: Statistics,
        problem,
        defaults: DefaultSettings,
        version,
        about,
        tutorial: showTutorial,
        exportSettings,
        importSettings: () => importSettings().catch(report),
        checkForUpdate: checkByHand,
        save: async next => {
            await SaveSettings(next);
            await apply(next);
        },
        closed: () => {
            settingsOpen = false;
            focusCurrent();
        },
    });
}

async function exportSettings(): Promise<string> {
    try {
        const path = await ExportSettings();
        // What the screen shows may not have been saved yet.
        return path ? 'Exported the saved settings and layouts.' : '';
    } catch (error) {
        return `Not exported: ${error}`;
    }
}

// importSettings reads a backup and, once agreed to, puts it to use. Layouts are
// added to those kept, replacing any of the same name.
async function importSettings() {
    const read = await ImportSettings();
    if (!read) {
        focusCurrent();
        return;
    }
    const incoming = layouts.parse(read.layouts);
    const count = incoming.length === 1 ? '1 layout' : `${incoming.length} layouts`;
    const sure = await ask({
        title: 'Import settings?',
        text: `Your settings will be replaced${incoming.length ? ` and ${count} added` : ''}.` +
            (read.problem ? `\n\nLeft at their defaults: ${read.problem}` : ''),
        action: 'Import', fields: [], submit: async () => '',
    });
    if (sure) {
        await SaveSettings(read.settings);
        await apply(read.settings);
        saved = layouts.parse(await LoadLayouts());
        for (const {name, layout} of incoming) saved = layouts.put(saved, name, layout) ?? saved;
        await SaveLayouts(JSON.stringify(saved));
        toast('Settings imported', panes.get(tab.focused)!.element);
    }
    focusCurrent();
}

function showTutorial() {
    if (settingsOpen || document.querySelector('.quit')) return;
    settingsOpen = true; // keys must not reach the panes behind it
    closePopover();
    tutorial(settings.keys, () => {
        settingsOpen = false;
        settings.tutorialSeen = true;
        TutorialSeen().catch(report);
        focusCurrent();
    });
}

// apply puts saved settings to work at once. Panes that had the old default
// colour or label position follow the new one; those the user changed keep theirs.
async function apply(next: models.Settings) {
    const {colour, labelPosition} = settings;
    Object.assign(settings, next);
    effect = next.effect;
    document.body.classList.toggle('retro', effect);
    showCRT(next.crt);
    showLook();
    await showWallpaper(); // after the settings are saved, which it reads
    WindowSetAlwaysOnTop(next.alwaysOnTop);
    applyColour(document.documentElement, next.colour);
    await document.fonts.load(`${next.fontSize}px "${next.font}"`).catch(console.error);
    for (const pane of panes.values()) {
        if (pane.colour === colour) pane.setColour(next.colour);
        if (pane.labelPosition === labelPosition) pane.setLabelPosition(next.labelPosition as Position);
        pane.setEffect(effect);
        pane.applySettings();
    }
    bindKeys();
    showSlideshow();
    ticks = 0; // ask at once for what has just been turned on
    render();
    // Turning the offer off also forgets what was kept for it.
    if (!next.restoreSession) {
        lastSession = '';
        await SaveSession('');
    }
}

// The layout is saved as it changes, so that it is there to offer again even
// after FlexCmd was ended without warning. Not before the question at start has
// been answered, or the old one would be lost.
let keeping = false;
let lastSession = '';

function saveSession() {
    // A window opened on a folder leaves the saved session for the next usual one.
    if (!keeping || !settings.restoreSession || openFolder) return;
    const text = JSON.stringify(session.saveTabs(
        tabs.map(each => ({
            name: tabs.length > 1 ? tabName(each) : each.name, ...(each.colour ? {colour: each.colour} : {}),
            layout: currentLayout(each),
        })), tabs.indexOf(tab)));
    if (text === lastSession) return;
    lastSession = text;
    SaveSession(text).catch(console.error);
}

async function toggleFullscreen() {
    const full = !await WindowIsFullscreen();
    // Full screen has no title bar.
    document.body.classList.toggle('fullscreen', full);
    if (full) WindowFullscreen();
    else WindowUnfullscreen();
}

// What a key can be bound to, by the names used in the settings file.
const commands: Record<string, () => void> = {
    splitRight: () => run('splitRight', tab.focused),
    splitDown: () => run('splitDown', tab.focused),
    duplicate: () => run('duplicate', tab.focused),
    duplicateOut: () => run('duplicateOut', tab.focused),
    focusLeft: () => move('left'),
    focusRight: () => move('right'),
    focusUp: () => move('up'),
    focusDown: () => move('down'),
    wider: () => grow('row', 1),
    narrower: () => grow('row', -1),
    taller: () => grow('column', 1),
    shorter: () => grow('column', -1),
    rename: () => panes.get(tab.focused)?.rename(),
    zoom: () => run('zoom', tab.focused),
    popout: () => run('popout', tab.focused),
    fontBigger: () => panes.get(tab.focused)?.zoomText(1),
    fontSmaller: () => panes.get(tab.focused)?.zoomText(-1),
    fontReset: () => panes.get(tab.focused)?.zoomText(0),
    close: () => run('close', tab.focused),
    newTab,
    closeTab: () => closeTab(tab).catch(report),
    nextTab: () => switchTab(after(tabs, tab, 1)),
    previousTab: () => switchTab(after(tabs, tab, -1)),
    slideshow: toggleSlideshow,
    fullscreen: () => toggleFullscreen().catch(report),
    history: openHistory,
    find: () => panes.get(tab.focused)?.find(),
    broadcast: toggleBroadcast,
    palette: openPalette,
};

let bindings: [Chord, () => void][] = [];
let unusable: string[] = [];

function bindKeys() {
    bindings = [];
    unusable = [];
    for (const [name, keys] of Object.entries(settings.keys)) {
        if (keys === '') continue; // turned off
        const chord = parse(keys);
        if (chord && Object.hasOwn(commands, name)) bindings.push([chord, commands[name]]);
        else unusable.push(`${name}: "${keys}"`);
    }
}
bindKeys();

function shortcut(event: KeyboardEvent): (() => void) | undefined {
    // While a list, a label or the settings are in use, keys belong to them.
    const target = event.target as Element;
    if (settingsOpen || document.querySelector('.quit') || target.closest('.popover, .panel, input[type="text"], input:not([type])')) return undefined;
    return bindings.find(([chord]) => matches(chord, event))?.[1];
}

// Ctrl+A is for what is in a text box, or for the shell, which a terminal reads
// from a box of its own. Elsewhere it would select the whole window.
window.addEventListener('keydown', event => {
    if (event.ctrlKey && event.code === 'KeyA' && !(event.target as Element).closest('input, textarea')) {
        event.preventDefault();
    }
});

// While the slideshow runs, a key only ends it: it must not reach a terminal
// that may be about to change. Registered ahead of the shortcuts.
window.addEventListener('keydown', event => {
    if (!slideshow.running || busy() || ['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) return;
    if (event.altKey && event.key === 'F4') return;
    const action = shortcut(event);
    if (action === commands.fullscreen || action === commands.nextTab || action === commands.previousTab) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    stopSlideshow();
}, true);
window.addEventListener('pointerdown', event => {
    if ((event.target as Element).closest('#workspace, #statusbar')) stopSlideshow();
}, true);

// Capture phase: shortcuts must not also reach the shell.
window.addEventListener('keydown', event => {
    const action = shortcut(event);
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    action();
}, true);

const paneRunning = (session: number) => [...panes.values()].find(pane => pane.session === session);

// Listen before starting any shell, so no early output is lost.
EventsOn('output', (session: number, data: string) => {
    paneRunning(session)?.write(Uint8Array.from(atob(data), c => c.charCodeAt(0)));
});
EventsOn('exit', (session: number) => {
    const pane = paneRunning(session);
    if (pane) shellExited(pane);
});

// A pane's own window was closed from the taskbar or by keys.
EventsOn('popout-close', (id: number) => bringBack(id));

// The loading screen from index.html goes once the window's look is ready.
function dismissSplash() {
    const splash = document.getElementById('splash');
    if (!splash) return;
    splash.classList.add('gone');
    setTimeout(() => splash.remove(), 200);
}

// The window's X was pressed.
EventsOn('close-requested', () => {
    CloseAsked().catch(console.error);
    saveSession();
    confirmQuit().catch(report);
});

// Windows was about to restart, shut down or sign out, and was held off.
EventsOn('restart-held', () => {
    report('Windows tried to restart or shut down, and FlexCmd held it off. Use Windows\' own choice to cancel it or go on regardless.');
});

// Windows has installed an update and is waiting to restart, which it may do any time.
EventsOn('update-pending', () => {
    report('A Windows update is waiting for a restart, and Windows may restart without asking. Save your work and restart when it suits you.');
});

// Looking quietly: being offline, or nothing published yet, is not worth saying.
const lookQuietly = async () => {
    if (updatable && (await Preferences()).settings.checkUpdates) await findUpdate();
};
lookQuietly().catch(console.warn);
setInterval(() => lookQuietly().catch(console.warn), 24 * 60 * 60 * 1000);

// Commands from before, for the suggestions; the oldest go in first.
if (settings.history) {
    History().then(records => {
        for (const record of records.reverse()) {
            if (record.kind === 'command') remember(record.shell, record.command ?? '');
        }
    }).catch(console.warn);
}

showWallpaper().catch(console.error);

if (problem) report(problem);
else if (unusable.length) report(`Key bindings not understood in the settings file: ${unusable.join(', ')}`);

// The gaps between panes follow the default colour.
applyColour(document.documentElement, settings.colour);
document.body.classList.toggle('retro', effect);
showCRT(settings.crt);
showLook();
// Full screen has no title bar.
if (settings.launchMode === 'fullscreen') document.body.classList.add('fullscreen');
// The terminal measures its character cells once, so the font must be ready.
await document.fonts.load(`${settings.fontSize}px "${settings.font}"`).catch(console.error);
dismissSplash();

// freshTab is one pane with the shell and colour chosen last.
function freshTab(): Tab {
    const first = createPane({
        shell: (startShell || settings.shell) as Shell,
        colour: settings.colour,
        labelPosition: settings.labelPosition as Position,
    });
    if (openFolder) first.startIn(openFolder);
    return {name: '', colour: '', number: 1, root: {pane: first.id}, focused: first.id, zoomed: 0};
}

// previousTabs offers the saved session. Programs that were running are gone,
// so only the panes, their labels and their folders come back.
async function previousTabs(): Promise<{tabs: Tab[]; active: number} | undefined> {
    // An administrator window has a saved session of its own.
    if (!settings.restoreSession || openFolder) return undefined;
    const saved = session.parseTabs(await LoadSession());
    const fresh = {shell: settings.shell, colour: settings.colour, folder: settings.startFolder || home};
    if (!saved) return undefined;
    const [first] = saved.tabs;
    if (saved.tabs.length === 1 && !first.name && !first.colour && !session.worthRestoring(first.layout, fresh)) return undefined;
    const count = saved.tabs.reduce((sum, {layout}) => sum + session.saved(layout).length, 0);
    const where = saved.tabs.length > 1 ? ` in ${saved.tabs.length} tabs` : '';
    const wanted = await ask({
        title: 'Restore last session?',
        text: `${count === 1 ? '1 pane' : `${count} panes`}${where}, with labels and folders. ` +
            'Programs that were running are not started again.',
        action: 'Restore',
        refuse: 'Start fresh',
        ready: true,
        fields: [],
        submit: async () => '',
    });
    if (!wanted) return undefined;
    const names = numbered(saved.tabs.map(({name}) => name));
    return {
        tabs: saved.tabs.map(({layout, colour = ''}, i) => {
            const root = restorePanes(layout);
            return {...names[i], colour, root, focused: layoutPanes(root)[0], zoomed: 0};
        }),
        active: saved.active,
    };
}

const previous = await previousTabs();
tabs = previous?.tabs ?? [freshTab()];
tab = tabs[previous?.active ?? 0];
render();
showSlideshow();
for (const each of tabs) for (const id of layoutPanes(each.root)) panes.get(id)!.open();
focusCurrent();
new ResizeObserver(render).observe(workspace);
keeping = true;
setInterval(() => tick().catch(console.warn), 1000);
setInterval(saveSession, 2000);
if (!settings.tutorialSeen) showTutorial();

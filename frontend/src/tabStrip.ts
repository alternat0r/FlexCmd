// The tabs in the title bar, and the button for a new one.

import {textOn} from './labelStyle';
import {tip} from './tooltip';
import {button, make} from './ui';

const SLIDE = 160; // milliseconds a tab takes to move over

export class TabStrip {
    readonly element = make('div', 'tabstrip');
    private readonly list = make('div', 'tabs');
    private readonly add = button('tab-add', '+');
    private readonly events: {
        select(at: number): void; close(at: number): void; rename(at: number): void; add(): void;
        move(from: number, to: number): void;
        menu(at: number, anchor: HTMLElement): void;
    };
    private dragged = false; // the button being let go has moved a tab
    private order: object[] = []; // the tabs as last shown
    private held?: object; // the one being dragged

    constructor(events: TabStrip['events']) {
        this.events = events;
        this.list.setAttribute('role', 'tablist');
        this.add.addEventListener('click', () => events.add());
        this.element.append(this.list, this.add);
        // The keyboard stays where it was, usually in a terminal.
        this.element.addEventListener('mousedown', event => event.preventDefault());
    }

    // show draws the tabs. A lone tab needs no showing, only the button. Those
    // there are kept, so that the second click of a double-click finds its tab.
    show(tabs: {colour: string}[], names: string[], current: number, keys: Record<string, string>) {
        // Where each tab is on the screen, if any is about to change places.
        const was = new Map<object, number>();
        if (tabs.length !== this.order.length || tabs.some((tab, at) => tab !== this.order[at])) {
            Array.from(this.list.children).forEach((element, at) => was.set(this.order[at], element.getBoundingClientRect().left));
        }
        this.order = [...tabs];
        const wanted = names.length > 1 ? names.length : 0;
        while (this.list.children.length > wanted) this.list.lastElementChild!.remove();
        while (this.list.children.length < wanted) this.list.append(this.tab(this.list.children.length));
        Array.from(this.list.children as HTMLCollectionOf<HTMLElement>).forEach((element, at) => {
            const [name, close] = Array.from(element.children) as HTMLElement[];
            const {colour} = tabs[at];
            element.classList.toggle('coloured', colour !== '');
            element.style.setProperty('--tab-colour', colour);
            element.style.setProperty('--tab-text', colour && textOn(colour));
            if (name.textContent !== names[at]) name.textContent = names[at];
            element.classList.toggle('current', at === current);
            name.setAttribute('aria-selected', String(at === current));
            tip(name, `${names[at]}. Double-click to rename, right-click for its colour.`);
            tip(close, 'Close tab', keys.closeTab);
        });
        tip(this.add, 'New tab', keys.newTab);
        // Those that changed places slide there. The dragged one follows the
        // pointer instead.
        if (was.size) {
            Array.from(this.list.children as HTMLCollectionOf<HTMLElement>).forEach((element, at) => {
                const from = was.get(tabs[at]);
                if (tabs[at] !== this.held) this.slide(element, from);
            });
        }
    }

    // slide brings a tab to its place from where it was on the screen.
    private slide(element: HTMLElement, from: number | undefined) {
        element.getAnimations().forEach(animation => animation.cancel());
        const by = from === undefined ? 0 : from - element.getBoundingClientRect().left;
        if (Math.abs(by) < 1 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        element.animate([{transform: `translateX(${by}px)`}, {transform: 'none'}], {duration: SLIDE, easing: 'ease-out'});
    }

    // nameOf is what a list about a tab opens by.
    nameOf(at: number) {
        return this.list.children[at]?.firstElementChild as HTMLElement | undefined;
    }

    private tab(at: number): HTMLElement {
        const element = make('div', 'tab');
        element.addEventListener('contextmenu', event => {
            event.preventDefault();
            this.events.menu(at, name);
        });
        const name = button('tab-name');
        name.setAttribute('role', 'tab');
        name.addEventListener('click', () => {
            if (!this.dragged) this.events.select(at);
        });
        name.addEventListener('pointerdown', event => this.drag(event, at));
        name.addEventListener('dblclick', () => this.events.rename(at));
        const close = button('tab-close', '✕');
        close.addEventListener('click', () => this.events.close(at));
        element.append(name, close);
        return element;
    }

    // drag moves a tab along the strip while the button is held. The elements
    // stay where they are: what they show changes places, and they are moved
    // about only to look as if the tabs themselves did.
    private drag(down: PointerEvent, from: number) {
        this.dragged = false;
        if (down.button !== 0) return;
        const tab = this.order[from];
        // Where on the tab it was taken hold of.
        const grip = down.clientX - this.list.children[from].getBoundingClientRect().left;
        let lifted: HTMLElement | undefined; // the element now showing it
        const putDown = () => {
            lifted?.classList.remove('held');
            lifted?.style.removeProperty('transform');
            lifted = undefined;
        };
        const move = (event: PointerEvent) => {
            if (!this.dragged && Math.abs(event.clientX - down.clientX) < 6) return; // a click, not a drag
            if (!this.dragged) {
                this.dragged = true;
                this.held = tab;
                this.element.classList.add('dragging');
                this.events.select(from);
            }
            let at = this.order.indexOf(tab);
            if (at < 0) return; // closed meanwhile
            // Tabs are all of one width. It goes no further than either end,
            // and changes places once more than half way over another.
            const {left} = this.list.getBoundingClientRect();
            const width = (this.list.children[at] as HTMLElement).offsetWidth;
            const last = this.list.children.length - 1;
            const x = Math.min(left + last * width, Math.max(left, event.clientX - grip));
            const to = Math.min(last, Math.round((x - left) / width));
            if (to !== at) {
                putDown();
                this.events.move(at, to);
                at = this.order.indexOf(tab);
            }
            lifted = this.list.children[at] as HTMLElement;
            lifted.getAnimations().forEach(animation => animation.cancel());
            lifted.classList.add('held');
            lifted.style.transform = `translateX(${x - left - at * width}px)`;
        };
        const up = () => {
            this.element.classList.remove('dragging');
            this.held = undefined;
            // Let go, it settles into its place.
            const element = lifted;
            const from = element?.getBoundingClientRect().left;
            putDown();
            if (element) this.slide(element, from);
            window.removeEventListener('pointermove', move);
            window.removeEventListener('pointerup', up);
            window.removeEventListener('pointercancel', up);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
        window.addEventListener('pointercancel', up);
    }
}

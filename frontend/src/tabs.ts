// Tabs: each has a pane tree of its own. No DOM code, so it can be tested alone.

import {panes, type Node} from './layout.ts';

export const MAX_TABS = 12;
export const MAX_TAB_NAME = 30;

export interface Tab {
    name: string; // '' for one that goes by its number
    number: number; // stays with the tab wherever it is moved
    colour: string; // "#rrggbb", or '' for the window's own
    root: Node;
    focused: number;
    zoomed: number; // pane filling the tab, or 0
}

export const tabName = (tab: Tab) => tab.name || `Tab ${tab.number}`;

// freeNumber is the lowest that no tab has.
export function freeNumber(taken: {number: number}[]): number {
    let number = 1;
    while (taken.some(tab => tab.number === number)) number++;
    return number;
}

// numbered reads saved names, where "Tab 3" is a tab that goes by its number.
export function numbered(names: string[]): {name: string; number: number}[] {
    const read = names.map(name => {
        const number = Number(/^Tab ([1-9]\d{0,3})$/.exec(name)?.[1] ?? 0);
        return {name: number ? '' : name, number};
    });
    for (const tab of read) tab.number ||= freeNumber(read);
    return read;
}

// move takes the tab at one place to another; those between make room.
export function move(tabs: Tab[], from: number, to: number) {
    if (!tabs[from] || to < 0 || to >= tabs.length) return;
    tabs.splice(to, 0, ...tabs.splice(from, 1));
}

// holding is the tab a pane is laid out in. One in its own window is in none.
export const holding = (tabs: Tab[], pane: number) => tabs.find(tab => panes(tab.root).includes(pane));

// after is the tab so many places along, going round at either end.
export function after(tabs: Tab[], from: Tab, by: number): Tab {
    return tabs[(((tabs.indexOf(from) + by) % tabs.length) + tabs.length) % tabs.length];
}

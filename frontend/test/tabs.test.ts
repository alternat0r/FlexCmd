import {test} from 'node:test';
import assert from 'node:assert/strict';

import {after, freeNumber, holding, move, numbered, tabName, type Tab} from '../src/tabs.ts';

const tab = (name: string, ...ids: number[]): Tab => ({
    name, number: ids[0], colour: '', focused: ids[0], zoomed: 0,
    root: ids.length === 1 ? {pane: ids[0]} : {direction: 'row', ratio: 0.5, first: {pane: ids[0]}, second: {pane: ids[1]}},
});

test('a tab without a name goes by its number', () => {
    const tabs = [tab('', 1), tab('Logs', 2), tab('', 4)];
    assert.deepEqual(tabs.map(tabName), ['Tab 1', 'Logs', 'Tab 4']);
    assert.equal(freeNumber(tabs), 3);
});

test('a moved tab keeps its name, and so it does when read back', () => {
    const tabs = [tab('', 1), tab('Logs', 2), tab('', 3)];
    move(tabs, 2, 0);
    assert.deepEqual(tabs.map(tabName), ['Tab 3', 'Tab 1', 'Logs']);
    move(tabs, 0, 9); // nowhere to go
    move(tabs, 7, 0);
    assert.deepEqual(tabs.map(tabName), ['Tab 3', 'Tab 1', 'Logs']);
    assert.deepEqual(numbered(tabs.map(tabName)), [{name: '', number: 3}, {name: '', number: 1}, {name: 'Logs', number: 2}]);
});

test('a pane is found in its tab, and tabs go round', () => {
    const tabs = [tab('', 1, 2), tab('', 3), tab('', 4)];
    assert.equal(holding(tabs, 2), tabs[0]);
    assert.equal(holding(tabs, 9), undefined);
    assert.equal(after(tabs, tabs[2], 1), tabs[0]);
    assert.equal(after(tabs, tabs[0], -1), tabs[2]);
});

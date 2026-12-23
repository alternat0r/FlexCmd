import {test} from 'node:test';
import assert from 'node:assert/strict';

import {align, differs, splitLines} from '../src/compareLines.ts';

test('equal files line up with nothing different', () => {
    const rows = align([['a', 'b'], ['a', 'b']]);
    assert.deepEqual(rows, [['a', 'a'], ['b', 'b']]);
    assert.ok(rows.every(row => !differs(row)));
});

test('an added line sits beside a blank', () => {
    assert.deepEqual(align([['a', 'c'], ['a', 'b', 'c']]), [['a', 'a'], [undefined, 'b'], ['c', 'c']]);
});

test('a removed line leaves a blank in the other', () => {
    assert.deepEqual(align([['a', 'b', 'c'], ['a', 'c']]), [['a', 'a'], ['b', undefined], ['c', 'c']]);
});

test('three files line up against the first', () => {
    const rows = align([['a', 'b', 'c'], ['a', 'x', 'c'], ['a', 'b']]);
    assert.equal(rows.length, 4);
    assert.deepEqual(rows[0], ['a', 'a', 'a']);
    assert.ok(rows.slice(1).every(differs));
    assert.deepEqual(rows.flat().filter(cell => cell === 'c'), ['c', 'c']);
});

test('nothing against something', () => {
    assert.deepEqual(align([[], ['a']]), [[undefined, 'a']]);
});

test('lines are split on any ending, and a final one is not an extra line', () => {
    assert.deepEqual(splitLines('\uFEFFa\r\nb\nc\r'), ['a', 'b', 'c']);
    assert.deepEqual(splitLines(''), ['']);
});

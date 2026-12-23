import {test} from 'node:test';
import assert from 'node:assert/strict';

import {LARGE_FILE, MANY_FILES, fileSize, warning} from '../src/openFiles.ts';

test('a few small files need no asking', () => {
    assert.equal(warning(['a.txt', 'b.txt'], [100, 2000]), '');
    assert.equal(warning(['dir'], [-1]), '');
});

test('a large file is named with its size', () => {
    const text = warning(['big.log'], [LARGE_FILE + 1]);
    assert.match(text, /big\.log is 10\.0 MB/);
    assert.match(text, /Open anyway\?$/);
});

test('many files are counted, and several large ones summed up', () => {
    const names = Array.from({length: MANY_FILES}, (_, i) => `f${i}`);
    assert.match(warning(names, names.map(() => 1)), /8 items at once/);
    assert.match(warning(['a', 'b'], [LARGE_FILE * 2, LARGE_FILE * 3]), /2 of them are large \(up to 30\.0 MB\)/);
});

test('sizes read plainly', () => {
    assert.equal(fileSize(10), '1 KB');
    assert.equal(fileSize(5 * 1024 ** 2), '5.0 MB');
    assert.equal(fileSize(3 * 1024 ** 3), '3.0 GB');
});

test('a file slow to compare is named', async () => {
    const {comparison, SLOW_TO_COMPARE} = await import('../src/openFiles.ts');
    assert.equal(comparison(['a'], [10]), '');
    assert.match(comparison(['a', 'b'], [SLOW_TO_COMPARE + 1, 5]), /^a is large/);
});

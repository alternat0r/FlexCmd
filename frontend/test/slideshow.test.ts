import {test, mock} from 'node:test';
import assert from 'node:assert/strict';

import {duration, seconds, Slideshow} from '../src/slideshow.ts';

test('it advances until stopped, and a restart gives the full time again', () => {
    mock.timers.enable({apis: ['setInterval']});
    let advanced = 0;
    const show = new Slideshow(() => advanced++);
    show.restart(); // nothing to restart
    assert.equal(show.running, false);
    show.start(5);
    mock.timers.tick(5_000);
    mock.timers.tick(5_000);
    assert.equal(advanced, 2);
    mock.timers.tick(4_000);
    show.restart();
    mock.timers.tick(4_000);
    assert.equal(advanced, 2);
    mock.timers.tick(1_000);
    assert.equal(advanced, 3);
    show.stop();
    mock.timers.tick(60_000);
    assert.equal(advanced, 3);
    assert.equal(show.running, false);
    mock.timers.reset();
});

test('times are checked and named', () => {
    assert.equal(seconds(' 12 '), 12);
    for (const bad of ['', '2', '3601', '4.5', 'ten']) assert.equal(seconds(bad), undefined);
    assert.equal(duration(45), '45 s');
    assert.equal(duration(300), '5 min');
});

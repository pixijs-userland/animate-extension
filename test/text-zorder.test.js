"use strict";

const assert = require('node:assert/strict');
const test = require('node:test');
const TextInstance = require('../src/extension/publish/instances/TextInstance');
const Timeline = require('../src/extension/publish/items/Timeline');

function createText()
{
    const item = {
        library: {meta: {outputVersion: '2.0'}},
        behaviour: {name: null, lineMode: 'single'},
        paras: [{
            alignment: 'center',
            textRun: [{style: {fontStyle: 'RegularStyle', fontName: 'Arial', fontSize: 20, fontColor: '#000000'}}]
        }],
        txt: 'Target'
    };
    const instance = new TextInstance(item, 1);
    instance.addToFrame(0, {
        type: 'Place',
        transform: {a: 2, b: 0, c: 0, d: 1, tx: 100, ty: 50},
        bounds: {x: 3, y: 4, width: 40, height: 20}
    });
    return instance;
}

function render(instance, compress)
{
    const timeline = Object.create(Timeline.prototype);
    timeline.totalFrames = 4;
    timeline.masks = [];
    timeline.addChildren = [];
    timeline.postBuffer = '';
    const renderer = {compress, template: () => 'new Text("Target")'};
    const declaration = timeline.renderInstance(renderer, instance);
    return {declaration, timedChildren: timeline.postBuffer};
}

for (const compress of [false, true])
{
    test(`ZOrder keeps centered text static (compress=${compress})`, () => {
        const reference = createText();
        const withZOrder = createText();
        withZOrder.addToFrame(2, {type: 'ZOrder', instanceId: 1, placeAfter: 2});

        assert.equal(withZOrder.isAnimated, false);
        assert.deepEqual(Object.keys(withZOrder.frames), ['0']);
        const expected = render(reference, compress);
        const actual = render(withZOrder, compress);
        assert.deepEqual(actual, expected);
        assert.ok(actual.declaration.includes(compress ? '.t(150, 56, 2)' : '.setTransform(150, 56, 2)'));
        assert.equal(actual.timedChildren, compress ? '.at(instance1)' : '.addTimedChild(instance1)');
    });

    test(`ZOrder does not alter animated text frames (compress=${compress})`, () => {
        const reference = createText();
        const withZOrder = createText();
        for (const instance of [reference, withZOrder])
        {
            instance.addToFrame(3, {
                type: 'Move',
                transform: {a: 2, b: 0, c: 0, d: 1, tx: 120, ty: 50}
            });
        }
        withZOrder.addToFrame(2, {type: 'ZOrder', instanceId: 1, placeAfter: 2});

        assert.equal(withZOrder.isAnimated, true);
        const result = render(withZOrder, compress);
        assert.deepEqual(result, render(reference, compress));
        assert.match(result.timedChildren, compress ? /0X100/ : /x:\s*100/);
        assert.match(result.timedChildren, compress ? /3X120/ : /x:\s*120/);
    });
}

test('no-op commands preserve an existing tween frame and removal timing', () => {
    const instance = createText();
    const tween = {endFrame: 3};
    instance.startTween(1, tween);
    instance.addToFrame(1, {type: 'ZOrder'});
    instance.addToFrame(3, {type: 'Remove'});

    assert.equal(instance.frames[1].tween, tween);
    assert.equal(instance.frames[3], undefined);
    assert.equal(instance.endFrame, 3);
    assert.equal(instance.isAnimated, true);
});

test('ZOrder preserves other properties on the same frame', () => {
    const instance = createText();
    instance.addToFrame(2, {type: 'Visibility', visibility: false});
    instance.addToFrame(2, {type: 'ZOrder'});

    assert.equal(instance.frames[2].v, 0);
    assert.equal(instance.isAnimated, true);
});

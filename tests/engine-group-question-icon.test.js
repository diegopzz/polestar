'use strict';
// #7296: the group-question banner wore the kill sword on every step; accept and other goals get their glyph.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { playGuide } = require('./helpers/play-guide');

test('group question icon follows the live step goal for that quest (#7296)', () => {
	const [acceptIcon] = playGuide([
		'step Group pick-up',
		'  when group 7',
		'  accept 7 "Kobold Camp Cleanup"',
		'step Group hunt',
		'  when group 7',
		'  kill 6 quest 7 "Kobold Camp Cleanup"',
	], 'emit(E.GroupQuestionIcon(7))');
	assert.equal(acceptIcon, 'icon-accept');

	const [killIcon] = playGuide([
		'step Group hunt',
		'  when group 7',
		'  kill 6 quest 7 "Kobold Camp Cleanup"',
	], 'emit(E.GroupQuestionIcon(7))');
	assert.equal(killIcon, 'icon-kill');
});
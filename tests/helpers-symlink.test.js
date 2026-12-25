'use strict';
// tests/helpers/symlink.js: the one skip reason for a test that makes a symbolic link where the account cannot.

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { NO_SYMLINK } = require('./helpers/symlink');

// macOS and Linux give every account the right (CI's runners among them): there nothing skips for it. A probe
// gone wrong there would pass over the tests that use it unsaid.
test('where every account makes a symbolic link (macOS, Linux), the skip reason is false', { skip: process.platform === 'win32' && 'on Windows the right is the account\'s' }, () => {
	assert.equal(NO_SYMLINK, false);
});

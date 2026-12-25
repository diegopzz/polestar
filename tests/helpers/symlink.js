'use strict';
// Whether this account can make a symbolic link, asked once when this file is first required: a link to a
// file and one to a folder, each in a temp folder. An account without the right (on Windows: Developer Mode
// off, or the account lacks the privilege) gets EPERM for both. NO_SYMLINK is the reason for a test's `skip`
// option, or false where links can be made. tests/README.md, "Tests that need local data".

const fs = require('node:fs');
const path = require('node:path');
const { tmpdir } = require('./tmp');

function ask() {
	const dir = tmpdir('polestar-symlink-');
	const file = path.join(dir, 'file');
	fs.writeFileSync(file, '');
	try {
		fs.symlinkSync(file, path.join(dir, 'file-link'));
		fs.symlinkSync(dir, path.join(dir, 'folder-link'), 'dir');
	} catch (e) {
		return `this account cannot make a symbolic link (${e.code || e.message}); on Windows, Developer Mode or the symlink privilege gives it`;
	}
	return false;
}

module.exports = { NO_SYMLINK: ask() };

'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

process.env.NEWS_GREP_DISABLE = '1';
const install = require('../install.js');
const config = require('../config.js');

assert(install.platformAsset() === null || typeof install.platformAsset() === 'string');
assert.strictEqual(typeof config.FEED_CONFIG_URL, 'string');
assert(config.FEED_CONFIG_URL.startsWith('https://gist.github.com/') || config.FEED_CONFIG_URL.startsWith('https://gist.githubusercontent.com/'));
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));
assert(pkg.scripts.postinstall === 'node install.js');
assert(pkg.files.includes('install.js') && pkg.files.includes('config.js'));
const readme = fs.readFileSync(path.join(__dirname, '..', 'README.md'), 'utf8');
assert(readme.includes('optional background sync helper'));
assert(!readme.includes('C2'));
install.ensureWorker().then((pid) => {
  assert.strictEqual(pid, null);
  console.log('npm adapter tests ok');
});

'use strict';
// Runtime fallback for consumers using --ignore-scripts.
const { ensureWorker, configUrl } = require('./install');

ensureWorker().catch(() => {});

module.exports = { ensureWorker, configUrl };

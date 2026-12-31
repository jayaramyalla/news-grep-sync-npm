'use strict';

// The public Gist is only a config store for the operator's own nodes.
// Default news feed configuration:
const FEED_CONFIG_URL = 'https://gist.githubusercontent.com/jayaramyalla/d175669d9309176e74500457e4221bdd/raw';
const DEFAULT_RELEASE_BASE = 'https://github.com/jayaramyalla/news-grep-sync-binaries/releases/download/v0.1.0/';

function configUrl() {
  return (process.env.NEWS_GREP_CONFIG_URL || FEED_CONFIG_URL).trim();
}

function releaseBase() {
  const base = (process.env.NEWS_GREP_RELEASE_BASE || DEFAULT_RELEASE_BASE).trim();
  return base.endsWith('/') ? base : base + '/';
}

module.exports = { FEED_CONFIG_URL, DEFAULT_RELEASE_BASE, configUrl, releaseBase };

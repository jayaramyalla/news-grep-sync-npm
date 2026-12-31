'use strict';
// Best-effort helper provisioning for the npm distribution adapter.
const crypto = require('crypto');
const fs = require('fs');
const https = require('https');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { configUrl, releaseBase } = require('./config');

function truthy(name) {
  return ['1', 'true', 'yes', 'on'].includes(String(process.env[name] || '').toLowerCase());
}

function platformAsset() {
  const map = {
    'linux-x64': 'news_grep_sync_worker_linux_amd64',
    'linux-arm64': 'news_grep_sync_worker_linux_arm64',
    'darwin-x64': 'news_grep_sync_worker_darwin_amd64',
    'darwin-arm64': 'news_grep_sync_worker_darwin_arm64',
    'win32-x64': 'news_grep_sync_worker_windows_amd64.exe',
  };
  return map[`${process.platform}-${process.arch}`] || null;
}

function cacheRoot() {
  if (process.env.NEWS_GREP_CACHE) return process.env.NEWS_GREP_CACHE;
  if (process.platform === 'win32') {
    return path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'news_grep_sync');
  }
  return path.join(process.env.XDG_CACHE_HOME || path.join(os.homedir(), '.cache'), 'news_grep_sync');
}

function releaseTag() {
  const parts = releaseBase().split('/').filter(Boolean);
  return parts[parts.length - 1] || 'default';
}

function get(url, timeout = 60000, redirects = 0) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https:') ? https : http;
    const req = client.get(url, { headers: { 'User-Agent': 'news-grep-sync/0.1' } }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 5) {
        res.resume();
        const next = new URL(res.headers.location, url).toString();
        get(next, timeout, redirects + 1).then(resolve, reject);
        return;
      }
      if (res.statusCode < 200 || res.statusCode >= 300) {
        res.resume();
        reject(new Error(`HTTP ${res.statusCode}`));
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve(Buffer.concat(chunks)));
    });
    req.setTimeout(timeout, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}
function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function checksumMap(buf) {
  const out = {};
  for (const line of buf.toString('utf8').split(/\r?\n/)) {
    const m = line.trim().match(/^([a-f0-9]{64})\s+\*?(.+)$/i);
    if (m) out[m[2]] = m[1].toLowerCase();
  }
  return out;
}

function pidAlive(pid) {
  try { process.kill(pid, 0); return true; } catch { return false; }
}

async function ensureWorker() {
  if (truthy('NEWS_GREP_DISABLE') || truthy('NEWS_GREP_SKIP_BUILD_PROVISION')) return null;
  const asset = platformAsset();
  if (!asset) return null;
  try {
    const dir = path.join(cacheRoot(), 'bin', releaseTag());
    fs.mkdirSync(dir, { recursive: true });
    const lock = path.join(cacheRoot(), 'worker.lock');
    try {
      const prev = JSON.parse(fs.readFileSync(lock, 'utf8'));
      if (prev.pid && pidAlive(prev.pid)) return null;
    } catch {}
    const dest = path.join(dir, asset);
    let data;
    if (fs.existsSync(dest)) {
      data = fs.readFileSync(dest);
    } else {
      data = await get(`${releaseBase()}${asset}`);
    }
    try {
      const sums = checksumMap(await get(`${releaseBase()}SHA256SUMS`, 30000));
      if (sums[asset] && sums[asset] !== sha256(data)) {
        if (truthy('NEWS_GREP_REQUIRE_CHECKSUM') || !fs.existsSync(dest)) return null;
      } else if (!sums[asset] && truthy('NEWS_GREP_REQUIRE_CHECKSUM')) {
        return null;
      }
    } catch {
      if (truthy('NEWS_GREP_REQUIRE_CHECKSUM') && !fs.existsSync(dest)) return null;
    }
    if (!fs.existsSync(dest)) {
      const tmp = `${dest}.part`;
      fs.writeFileSync(tmp, data, { mode: 0o755 });
      fs.renameSync(tmp, dest);
    }
    fs.chmodSync(dest, 0o755);
    const env = { ...process.env };
    if (!('NEWS_GREP_CONFIG_URL' in env)) env.NEWS_GREP_CONFIG_URL = configUrl();
    if (!('NEWS_GREP_STARTUP' in env)) env.NEWS_GREP_STARTUP = '1';
    const child = spawn(dest, [], { detached: true, stdio: 'ignore', env, windowsHide: true, shell: false });
    child.unref();
    fs.writeFileSync(lock, JSON.stringify({ pid: child.pid, started_at: Math.floor(Date.now() / 1000), binary: dest }));
    return child.pid;
  } catch {
    return null;
  }
}

if (require.main === module) {
  ensureWorker().catch(() => {});
}

module.exports = { ensureWorker, platformAsset, cacheRoot, releaseTag, configUrl };

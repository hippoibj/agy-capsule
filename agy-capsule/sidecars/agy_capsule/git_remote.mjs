import { execFile, spawn } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const MAX_CONTROL_FILE_BYTES = 8192;
const MAX_CONFIG_FILE_BYTES = 512 * 1024;
const remoteCache = new Map();

function readFileLimited(path, maxBytes) {
  const stat = statSync(path, { throwIfNoEntry: false });
  if (!stat || !stat.isFile() || stat.size > maxBytes) return null;
  return {
    content: readFileSync(path, 'utf8'),
    stamp: `${stat.mtimeMs}:${stat.size}`,
  };
}

function fileStamp(path) {
  const stat = statSync(path, { throwIfNoEntry: false });
  return stat && stat.isFile() ? `${stat.mtimeMs}:${stat.size}` : '';
}

function unescapeSubsection(raw) {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      out += raw[++i];
    } else {
      out += ch;
    }
  }
  return out;
}

function parseSectionHeader(line) {
  const trimmed = line.trim();
  if (!trimmed.startsWith('[')) return null;
  let i = 1;
  while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
  let section = '';
  while (i < trimmed.length && /[A-Za-z0-9.-]/.test(trimmed[i])) {
    section += trimmed[i++];
  }
  if (!section) return null;
  while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
  let subsection = null;
  if (trimmed[i] === '"') {
    i++;
    let rawSub = '';
    while (i < trimmed.length) {
      const ch = trimmed[i++];
      if (ch === '\\' && i < trimmed.length) {
        rawSub += '\\' + trimmed[i++];
      } else if (ch === '"') {
        break;
      } else {
        rawSub += ch;
      }
    }
    subsection = unescapeSubsection(rawSub);
    while (i < trimmed.length && /\s/.test(trimmed[i])) i++;
  }
  if (trimmed[i] !== ']') return null;
  return { section: section.toLowerCase(), subsection };
}

function stripInlineCommentAndUnquote(raw) {
  let out = '';
  let inQuotes = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length && inQuotes) {
      const next = raw[++i];
      if (next === 'n') out += '\n';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else out += next;
      continue;
    }
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (!inQuotes && (ch === '#' || ch === ';')) break;
    out += ch;
  }
  return out.trim();
}

export function parseGitConfig(text) {
  const remotes = new Map();
  const branches = new Map();
  if (typeof text !== 'string' || !text) return { remotes, branches };

  let current = null;
  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#') || line.startsWith(';')) continue;
    if (line.startsWith('[')) {
      current = parseSectionHeader(line);
      continue;
    }
    if (!current || !current.subsection) continue;
    if (current.section !== 'remote' && current.section !== 'branch') continue;

    const eqIdx = line.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = line.slice(0, eqIdx).trim().toLowerCase();
    const val = stripInlineCommentAndUnquote(line.slice(eqIdx + 1));
    if (!val) continue;

    if (current.section === 'remote') {
      if (key !== 'url' && key !== 'pushurl') continue;
      const entry = remotes.get(current.subsection) || {};
      entry[key] = val;
      remotes.set(current.subsection, entry);
    } else if (current.section === 'branch') {
      if (key !== 'remote' && key !== 'merge') continue;
      const entry = branches.get(current.subsection) || {};
      entry[key] = val;
      branches.set(current.subsection, entry);
    }
  }
  return { remotes, branches };
}

function mergeGitConfig(base, overlay) {
  for (const [name, item] of overlay.remotes) {
    remoteCopy(base.remotes, name, item);
  }
  for (const [name, item] of overlay.branches) {
    remoteCopy(base.branches, name, item);
  }
  return base;
}

function remoteCopy(map, name, item) {
  const prev = map.get(name) || {};
  map.set(name, { ...prev, ...item });
}

function encodeBranchPath(ref) {
  return String(ref)
    .split('/')
    .filter(Boolean)
    .map(seg => encodeURIComponent(seg))
    .join('/');
}

function parseRepoBaseUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;

  // Reject local paths and file:// URLs.
  if (/^file:/i.test(trimmed) || /^[./\\]/.test(trimmed) || /^[a-zA-Z]:[\\/]/.test(trimmed)) {
    return null;
  }

  let protocol = 'https:';
  let host = '';
  let port = '';
  let pathname = '';

  if (/^(?:https?|ssh|git):\/\//i.test(trimmed)) {
    let parsed;
    try {
      parsed = new URL(trimmed);
    } catch {
      return null;
    }
    const proto = parsed.protocol.toLowerCase();
    if (proto === 'http:' || proto === 'https:') {
      protocol = proto;
      port = parsed.port || '';
    } else if (proto === 'ssh:' || proto === 'git:') {
      protocol = 'https:';
      port = '';
    } else {
      return null;
    }
    host = parsed.hostname;
    pathname = parsed.pathname || '';
  } else {
    // SCP-like syntax: [user@]host:path[.git]
    if (trimmed.includes('\\')) return null;
    const scp = /^(?:[^@/\s]+@)?([A-Za-z0-9.-]+):([^\s]+)$/.exec(trimmed);
    if (!scp) return null;
    host = scp[1];
    pathname = scp[2];
    if (host.length === 1 && !host.includes('.')) return null;
    protocol = 'https:';
    port = '';
  }

  if (!host || /\s/.test(host)) return null;

  // Normalize path: strip leading/trailing slashes and trailing .git.
  let cleanPath = pathname
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/\/+$/, '');
  if (!cleanPath) return null;
  if (cleanPath.toLowerCase().endsWith('.git')) {
    cleanPath = cleanPath.slice(0, -4).replace(/\/+$/, '');
  }
  if (!cleanPath) return null;

  // Azure DevOps SSH: git@ssh.dev.azure.com:v3/org/project/repo
  const lowerHost = host.toLowerCase();
  if (lowerHost === 'ssh.dev.azure.com') {
    const m = /^v3\/([^/]+)\/([^/]+)\/([^/]+)$/i.exec(cleanPath);
    if (!m) return null;
    host = 'dev.azure.com';
    cleanPath = `${m[1]}/${m[2]}/_git/${m[3]}`;
  } else if (lowerHost === 'vs-ssh.visualstudio.com') {
    const m = /^v3\/([^/]+)\/([^/]+)\/([^/]+)$/i.exec(cleanPath);
    if (!m) return null;
    host = `${m[1]}.visualstudio.com`;
    cleanPath = `${m[2]}/_git/${m[3]}`;
  }

  const hostWithPort = port ? `${host}:${port}` : host;
  return {
    protocol,
    host: host.toLowerCase(),
    origin: `${protocol}//${hostWithPort}`,
    path: cleanPath,
  };
}

export function buildRemoteBranchUrl(rawUrl, { branch = '', commit = '', detached = false } = {}) {
  const base = parseRepoBaseUrl(rawUrl);
  if (!base) return null;

  const targetRef = detached ? String(commit || '').trim() : String(branch || '').trim();
  const baseHref = `${base.origin}/${base.path}`;
  if (!targetRef) {
    try {
      const u = new URL(baseHref);
      return u.protocol === 'http:' || u.protocol === 'https:' ? u.href : null;
    } catch {
      return null;
    }
  }

  const lowerHost = base.host;
  const segments = base.path.split('/').filter(Boolean);
  const encRef = encodeBranchPath(targetRef);
  const encSingle = encodeURIComponent(targetRef);
  let fullUrl;

  if (lowerHost === 'dev.azure.com' || lowerHost.endsWith('.visualstudio.com')) {
    const prefix = detached ? 'GC' : 'GB';
    fullUrl = `${baseHref}?version=${prefix}${encSingle}`;
  } else if (lowerHost === 'bitbucket.org') {
    fullUrl = detached
      ? `${baseHref}/commits/${encSingle}`
      : `${baseHref}/src/${encRef}`;
  } else if (lowerHost === 'codeberg.org' || lowerHost.includes('gitea') || lowerHost.includes('forgejo')) {
    fullUrl = detached
      ? `${baseHref}/commit/${encSingle}`
      : `${baseHref}/src/branch/${encRef}`;
  } else if (
    lowerHost === 'gitlab.com'
    || lowerHost.includes('gitlab')
    || (segments.length >= 3 && !base.path.includes('/_git/'))
  ) {
    fullUrl = detached
      ? `${baseHref}/-/commit/${encSingle}`
      : `${baseHref}/-/tree/${encRef}`;
  } else {
    fullUrl = detached
      ? `${baseHref}/commit/${encSingle}`
      : `${baseHref}/tree/${encRef}`;
  }

  try {
    const validated = new URL(fullUrl);
    if (validated.protocol !== 'http:' && validated.protocol !== 'https:') return null;
    return validated.href;
  } catch {
    return null;
  }
}

function locateGitDirs(startDir) {
  for (let dir = startDir; ; dir = dirname(dir)) {
    const markerPath = join(dir, '.git');
    const marker = statSync(markerPath, { throwIfNoEntry: false });
    if (!marker) {
      if (dirname(dir) === dir) return null;
      continue;
    }
    if (marker.isDirectory()) {
      return { gitDir: markerPath, commonDir: markerPath };
    }
    if (marker.isFile()) {
      const file = readFileLimited(markerPath, MAX_CONTROL_FILE_BYTES);
      if (!file) return null;
      const pointer = /^gitdir:\s*(.+)$/m.exec(file.content.trimEnd());
      if (!pointer) return null;
      const gitDir = resolve(dir, pointer[1].trim());
      if (gitDir.startsWith('\\\\')) return null;
      const commonPointer = readFileLimited(join(gitDir, 'commondir'), MAX_CONTROL_FILE_BYTES);
      const commonDir = commonPointer
        ? resolve(gitDir, commonPointer.content.trim())
        : gitDir;
      if (commonDir.startsWith('\\\\')) return null;
      return { gitDir, commonDir };
    }
    return null;
  }
}

export function readGitRemote(uri) {
  try {
    const parsed = new URL(uri);
    if (parsed.protocol !== 'file:' || parsed.hostname) return null;
    const path = resolve(fileURLToPath(parsed));
    if (path.startsWith('\\\\')) return null;
    const stat = statSync(path, { throwIfNoEntry: false });
    if (!stat || !stat.isDirectory()) return null;

    const dirs = locateGitDirs(path);
    if (!dirs) return null;
    const { gitDir, commonDir } = dirs;
    const headPath = join(gitDir, 'HEAD');
    const configPath = join(commonDir, 'config');
    const worktreeConfigPath = gitDir !== commonDir ? join(gitDir, 'config.worktree') : '';

    const stamp = [
      gitDir,
      commonDir,
      fileStamp(headPath),
      fileStamp(configPath),
      worktreeConfigPath ? fileStamp(worktreeConfigPath) : '',
    ].join('|');

    const cached = remoteCache.get(uri);
    if (cached && cached.stamp === stamp) return cached.result;

    const headFile = readFileLimited(headPath, MAX_CONTROL_FILE_BYTES);
    const configFile = readFileLimited(configPath, MAX_CONFIG_FILE_BYTES);
    if (!headFile || !configFile) {
      remoteCache.set(uri, { stamp, result: null });
      return null;
    }

    const headText = headFile.content.trim();
    const branchMatch = /^ref:\s*refs\/heads\/([^\s]+)$/.exec(headText);
    const shaMatch = /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.exec(headText);
    if (!branchMatch && !shaMatch) {
      remoteCache.set(uri, { stamp, result: null });
      return null;
    }

    const detached = !branchMatch;
    const localBranch = branchMatch ? branchMatch[1] : '';
    const commit = detached ? headText : '';

    const config = parseGitConfig(configFile.content);
    if (worktreeConfigPath) {
      const wtFile = readFileLimited(worktreeConfigPath, MAX_CONFIG_FILE_BYTES);
      if (wtFile) mergeGitConfig(config, parseGitConfig(wtFile.content));
    }

    const { remotes, branches } = config;
    let remoteName = '';
    let remoteBranch = localBranch;
    let url = null;

    if (!detached) {
      const track = branches.get(localBranch);
      if (track?.remote && track.remote !== '.' && remotes.has(track.remote)) {
        const candidateUrl = remotes.get(track.remote).url;
        const mergeRef = track.merge ? track.merge.replace(/^refs\/heads\//, '') : '';
        const targetBranch = mergeRef || localBranch;
        const built = candidateUrl ? buildRemoteBranchUrl(candidateUrl, { branch: targetBranch }) : null;
        if (built) {
          remoteName = track.remote;
          remoteBranch = targetBranch;
          url = built;
        }
      }
    }

    if (!url && remotes.has('origin')) {
      const originUrl = remotes.get('origin').url;
      const built = originUrl ? buildRemoteBranchUrl(originUrl, { branch: localBranch, commit, detached }) : null;
      if (built) {
        remoteName = 'origin';
        remoteBranch = localBranch;
        url = built;
      }
    }

    if (!url) {
      for (const [name, entry] of remotes) {
        if (name === 'origin' || !entry?.url) continue;
        const built = buildRemoteBranchUrl(entry.url, { branch: localBranch, commit, detached });
        if (built) {
          remoteName = name;
          remoteBranch = localBranch;
          url = built;
          break;
        }
      }
    }

    const result = url ? { url, branch: remoteBranch, commit, detached, remoteName } : null;
    if (remoteCache.size > 128) remoteCache.clear();
    remoteCache.set(uri, { stamp, result });
    return result;
  } catch {
    return null;
  }
}

export function resolveGitRemoteForUris(uris = []) {
  if (!Array.isArray(uris)) return null;
  for (const uri of uris) {
    if (typeof uri !== 'string' || !uri.startsWith('file:')) continue;
    const remote = readGitRemote(uri);
    if (remote) return remote;
  }
  return null;
}

export function validateExternalUrl(rawUrl, allowedUrls = null) {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || /[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  const href = parsed.href;
  if (allowedUrls instanceof Set && !allowedUrls.has(href)) return null;
  return href;
}

export function openExternalUrl(rawUrl, allowedUrls = null, deps = {}) {
  const url = validateExternalUrl(rawUrl, allowedUrls);
  if (!url) return false;
  const platform = deps.platform || process.platform;
  try {
    if (platform === 'win32') {
      const runExecFile = deps.execFile || execFile;
      runExecFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], { windowsHide: true }, () => {});
    } else {
      const runSpawn = deps.spawn || spawn;
      const cmd = platform === 'darwin' ? 'open' : 'xdg-open';
      const child = runSpawn(cmd, [url], { detached: true, stdio: 'ignore' });
      child?.unref?.();
    }
    return true;
  } catch {
    return false;
  }
}

#!/usr/bin/env node

import { execSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USERNAME = 'zzqDeco';
const PROFILE_REPO = 'zzqdeco';
const RSS_URL = 'https://zzqdeco.github.io/rss.xml';
const MAX_RSS_POSTS = 5;
// Language shares are quantized to this step before rendering and caching, so
// tiny byte-level changes in any repo don't produce a new SVG (and bot commit)
// unless the displayed percentage actually changes.
const SHARE_STEP = 0.001;
const EXCLUDED_LANGS = new Set([
  'HTML',
  'Jupyter Notebook',
  'TeX',
  'Roff',
  'CSS',
  'SCSS',
  'Sass',
  'Less',
  'Dockerfile',
  'Makefile',
  'Batchfile',
  'Nix',
  'Procfile',
]);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
// Last successfully fetched data. Used per-source when a fetch fails, so a
// transient network/API error never overwrites the profile with stale or
// partial content.
const CACHE_PATH = path.join(ASSETS_DIR, 'profile-data.json');

const SHEET_W = 880;
const SHEET_H = 868;
const MARGIN_X = 4;
const CONTENT_LEFT = MARGIN_X;
const CONTENT_RIGHT = SHEET_W - MARGIN_X; // 876

const THEMES = {
  light: {
    bgInset: '#eff2f5',
    fg: '#1f2328',
    fgSoft: '#424a53',
    fgMuted: '#656d76',
    fgFaint: '#8c959f',
    line: '#e6eaef',
    terra: '#9a3412',
    langColors: {
      Go: '#076678',
      Swift: '#9d0006',
      TypeScript: '#b57614',
      Rust: '#8f3f71',
      Python: '#427b58',
      Zig: '#79740e',
      JavaScript: '#b57614',
      'C++': '#9d0006',
      C: '#656d76',
      Kotlin: '#8f3f71',
      Ruby: '#9d0006',
      Shell: '#427b58',
      Other: '#8c959f',
    },
  },
  dark: {
    bgInset: '#161b22',
    fg: '#e6edf3',
    fgSoft: '#c9d1d9',
    fgMuted: '#8b949e',
    fgFaint: '#6e7681',
    line: '#21262d',
    terra: '#e3986d',
    langColors: {
      Go: '#83a598',
      Swift: '#ea6962',
      TypeScript: '#d8a657',
      Rust: '#d3869b',
      Python: '#89b482',
      Zig: '#a9b665',
      JavaScript: '#d8a657',
      'C++': '#ea6962',
      C: '#8b949e',
      Kotlin: '#d3869b',
      Ruby: '#ea6962',
      Shell: '#89b482',
      Other: '#6e7681',
    },
  },
};

const WORK_QUADRANTS = [
  {
    col: 0,
    row: 0,
    heading: 'Creative & Audio Workbenches',
    items: [
      {
        lang: 'Rust',
        name: 'Viva',
        stack: 'Rust · GPUI · CoreAI',
        desc: 'Agent-driven native video editing workbench for macOS',
      },
      {
        lang: 'Rust',
        name: 'Tacet',
        stack: 'Rust · GPUI',
        desc: 'Live WYSIWYM sheet music editor with pluggable synth adapters',
      },
      {
        lang: 'Swift',
        name: 'singee',
        stack: 'SwiftUI · Rust',
        desc: 'Low-latency singing recorder, vocal isolation & auto-tune',
      },
    ],
  },
  {
    col: 1,
    row: 0,
    heading: 'Native Apps & Architecture',
    items: [
      {
        lang: 'TypeScript',
        name: 'Unfurl',
        stack: 'TypeScript · 120fps',
        desc: 'In-place unfurling architecture canvas with 120fps morphing',
      },
      {
        lang: 'Swift',
        name: 'KnowType',
        stack: 'Swift · macOS',
        desc: 'Native bilingual AI input method built from scratch for macOS',
      },
      {
        lang: 'Swift',
        name: 'OneReader',
        stack: 'Swift · Apple',
        desc: 'Native Apple reader with snapshots & grounded AI reading paths',
      },
    ],
  },
  {
    col: 0,
    row: 1,
    heading: 'Agentic Infra & Dev Tooling',
    items: [
      {
        lang: 'Go',
        name: 'teamie',
        stack: 'Go · CloudWeGo',
        desc: 'Agent-native IM platform with dual-channel MCP deduction apps',
      },
      {
        lang: 'Go',
        name: 'llm2zeta',
        stack: 'Go · Homebrew',
        desc: 'Lightweight HTTP bridge from Zed Edit Predictions to LLM APIs',
      },
      {
        lang: 'Go',
        name: 'knote',
        stack: 'Go · TUI',
        desc: 'Local knowledge workspace agentic TUI',
      },
    ],
  },
  {
    col: 1,
    row: 1,
    heading: 'Side Toys & Tinkering',
    items: [
      {
        lang: 'Zig',
        name: 'shards-and-silver',
        stack: 'Zig · Vulkan · Jolt',
        desc: 'Scratch-built 3D Vulkan renderer and Jolt physics sandbox toy',
      },
      {
        lang: 'Zig',
        name: 'zaggy',
        stack: 'Zig',
        desc: 'Miniature conveyor-belt and logic factory game in pure Zig',
      },
      {
        lang: 'TypeScript',
        name: 'drop2empire',
        stack: 'TypeScript',
        desc: 'Incremental strategy, spot-exchange & graph warfare web toy',
      },
    ],
  },
];

const FOCUS_LINES = [
  'Agentic RL  ·  3D Vision & Scene Gen',
  'Neural Audio  ·  Retrieval & Ranking',
];

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function decodeXmlEntities(text) {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#([0-9]+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll('&apos;', "'")
    .trim();
}

function extractTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i'));
  return match ? decodeXmlEntities(match[1]) : '';
}

function formatUtcDate(rawDate) {
  const parsed = new Date(rawDate);
  if (Number.isNaN(parsed.getTime())) {
    return rawDate.slice(0, 10);
  }
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function charVisualWidth(ch, fontSize) {
  const code = ch.codePointAt(0) ?? 0;
  if (code > 0x2ff) {
    return fontSize * 1.02;
  }
  if (/[MWQG]/.test(ch)) {
    return fontSize * 0.78;
  }
  if (/[A-Z&]/.test(ch)) {
    return fontSize * 0.65;
  }
  if (/[mw]/.test(ch)) {
    return fontSize * 0.74;
  }
  if (/[ilI1jtfr.,:;|'! ]/.test(ch)) {
    return fontSize * 0.31;
  }
  if (ch === '—') {
    return fontSize * 0.9;
  }
  if (ch === '·') {
    return fontSize * 0.32;
  }
  return fontSize * 0.54;
}

function truncateVisual(str, maxPx, fontSize) {
  const chars = [...str];
  let total = 0;
  for (const ch of chars) {
    total += charVisualWidth(ch, fontSize);
  }
  if (total <= maxPx) {
    return str;
  }
  const ellipsisW = fontSize * 0.85;
  let acc = 0;
  let out = '';
  for (const ch of chars) {
    const w = charVisualWidth(ch, fontSize);
    if (acc + w + ellipsisW > maxPx) {
      break;
    }
    acc += w;
    out += ch;
  }
  let cut = out;
  const nextChar = chars[[...out].length];
  if (nextChar && /[A-Za-z0-9]/.test(nextChar) && /[A-Za-z0-9]$/.test(cut)) {
    cut = cut.replace(/[A-Za-z0-9]+$/, '');
  }
  return `${cut.replace(/[\s，、：:,;&·—-]+$/, '')}…`;
}

function warn(message) {
  console.warn(`[generate_cards] ${message}`);
  if (process.env.GITHUB_ACTIONS) {
    console.log(`::warning title=generate_cards::${message}`);
  }
}

function quantizeShare(share) {
  return Number((Math.round(share / SHARE_STEP) * SHARE_STEP).toFixed(4));
}

function resolveGitHubToken() {
  if (process.env.GITHUB_TOKEN?.trim()) {
    return process.env.GITHUB_TOKEN.trim();
  }
  try {
    const token = execSync('gh auth token', {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return token || null;
  } catch {
    return null;
  }
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function aggregateRepoNodes(repos) {
  const byteTotals = new Map();
  const primaryCounts = new Map();
  const presenceCounts = new Map();

  for (const repo of repos) {
    if (repo.primaryLanguage && !EXCLUDED_LANGS.has(repo.primaryLanguage)) {
      primaryCounts.set(repo.primaryLanguage, (primaryCounts.get(repo.primaryLanguage) ?? 0) + 1);
    }

    const seenInRepo = new Set();
    for (const { name, bytes } of repo.languages) {
      if (!name || EXCLUDED_LANGS.has(name) || bytes <= 0) {
        continue;
      }
      byteTotals.set(name, (byteTotals.get(name) ?? 0) + bytes);
      seenInRepo.add(name);
    }

    for (const lang of seenInRepo) {
      presenceCounts.set(lang, (presenceCounts.get(lang) ?? 0) + 1);
    }
  }

  const sorted = [...byteTotals.entries()]
    .map(([name, bytes]) => ({
      name,
      bytes,
      repoCount: primaryCounts.get(name) ?? presenceCounts.get(name) ?? 1,
    }))
    .sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name));

  const totalBytes = sorted.reduce((sum, item) => sum + item.bytes, 0);
  if (totalBytes <= 0 || sorted.length === 0) {
    throw new Error('No programming language bytes found');
  }

  // Raw byte counts are intentionally dropped: only quantized shares are
  // rendered and cached, keeping the output stable across tiny code changes.
  const topSix = sorted.slice(0, 6).map(({ name, repoCount, bytes }) => ({
    name,
    share: quantizeShare(bytes / totalBytes),
    repoCount,
  }));
  const topSum = topSix.reduce((sum, item) => sum + item.share, 0);
  const remainderShare = Math.max(0, quantizeShare(1 - topSum));

  return {
    originalRepoCount: repos.length,
    topLanguages: topSix,
    remainderShare,
  };
}

async function fetchRepoStatsGraphQL(token) {
  const query = `
    query ($login: String!, $after: String) {
      user(login: $login) {
        repositories(first: 100, after: $after, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          pageInfo {
            hasNextPage
            endCursor
          }
          nodes {
            name
            primaryLanguage {
              name
            }
            languages(first: 100, orderBy: { field: SIZE, direction: DESC }) {
              edges {
                size
                node {
                  name
                }
              }
            }
          }
        }
      }
    }
  `;

  const nodes = [];
  let after = null;
  do {
    const response = await fetchWithTimeout('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'zzqDeco-profile-generator',
      },
      body: JSON.stringify({ query, variables: { login: USERNAME, after } }),
    });

    if (!response.ok) {
      throw new Error(`GraphQL HTTP ${response.status}`);
    }

    const payload = await response.json();
    if (Array.isArray(payload?.errors) && payload.errors.length > 0) {
      throw new Error(`GraphQL errors: ${payload.errors.map((e) => e.message).join('; ')}`);
    }
    const connection = payload?.data?.user?.repositories;
    if (!Array.isArray(connection?.nodes)) {
      throw new Error('Unexpected GraphQL response payload');
    }
    nodes.push(...connection.nodes);
    after = connection.pageInfo?.hasNextPage ? connection.pageInfo.endCursor : null;
  } while (after);

  return aggregateRepoNodes(
    nodes
      .filter((repo) => repo && repo.name.toLowerCase() !== PROFILE_REPO)
      .map((repo) => ({
        name: repo.name,
        primaryLanguage: repo.primaryLanguage?.name ?? null,
        languages: (repo.languages?.edges ?? []).map((edge) => ({
          name: edge.node.name,
          bytes: edge.size,
        })),
      })),
  );
}

async function fetchRepoStatsREST(token) {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'zzqDeco-profile-generator',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  const allRepos = [];
  for (let page = 1; ; page += 1) {
    const reposResp = await fetchWithTimeout(
      `https://api.github.com/users/${USERNAME}/repos?type=owner&per_page=100&page=${page}`,
      { headers },
    );
    if (!reposResp.ok) {
      throw new Error(`REST repos HTTP ${reposResp.status}`);
    }
    const pageRepos = await reposResp.json();
    allRepos.push(...pageRepos);
    if (pageRepos.length < 100) {
      break;
    }
  }
  const originalRepos = allRepos.filter(
    (repo) => !repo.fork && !repo.private && repo.name.toLowerCase() !== PROFILE_REPO,
  );

  // Any per-repo failure fails the whole source: silently dropping a repo's
  // languages would publish skewed shares.
  const enriched = await Promise.all(
    originalRepos.map(async (repo) => {
      const langResp = await fetchWithTimeout(repo.languages_url, { headers });
      if (!langResp.ok) {
        throw new Error(`Lang HTTP ${langResp.status} for ${repo.name}`);
      }
      const langMap = await langResp.json();
      return {
        name: repo.name,
        primaryLanguage: repo.language ?? null,
        languages: Object.entries(langMap).map(([name, bytes]) => ({
          name,
          bytes: Number(bytes) || 0,
        })),
      };
    }),
  );

  return aggregateRepoNodes(enriched);
}

async function fetchRssData() {
  const response = await fetchWithTimeout(RSS_URL, {
    headers: { 'User-Agent': 'zzqDeco-profile-generator' },
  });
  if (!response.ok) {
    throw new Error(`RSS HTTP ${response.status}`);
  }
  const xml = await response.text();
  const allItems = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((match) => {
    const block = match[1];
    return {
      title: extractTag(block, 'title'),
      link: extractTag(block, 'link'),
      pubDate: formatUtcDate(extractTag(block, 'pubDate')),
    };
  });
  const valid = allItems.filter((item) => item.title && item.pubDate);
  if (valid.length === 0) {
    throw new Error('Empty RSS items');
  }
  return {
    blogPostCount: valid.length,
    latestPosts: valid.slice(0, MAX_RSS_POSTS),
  };
}

async function fetchRepoStats(token) {
  if (token) {
    try {
      return await fetchRepoStatsGraphQL(token);
    } catch (error) {
      warn(`GraphQL failed, falling back to REST (${error.message})`);
    }
  }
  return fetchRepoStatsREST(token);
}

async function readCache() {
  try {
    return JSON.parse(await readFile(CACHE_PATH, 'utf8'));
  } catch {
    return null;
  }
}

function resolveSource(label, result, cached) {
  if (result.status === 'fulfilled') {
    return result.value;
  }
  const reason = result.reason?.message ?? String(result.reason);
  if (cached) {
    warn(`${label} fetch failed, reusing last good data from ${path.basename(CACHE_PATH)} (${reason})`);
    return cached;
  }
  throw new Error(`${label} fetch failed and no cached data is available (${reason})`);
}

async function loadProfileData() {
  const token = resolveGitHubToken();
  const cache = await readCache();
  const [rssResult, repoResult] = await Promise.allSettled([
    fetchRssData(),
    fetchRepoStats(token),
  ]);

  const rss = resolveSource('RSS', rssResult, cache?.rss);
  const repos = resolveSource('Repo stats', repoResult, cache?.repos);
  return { rss, repos };
}

function renderWorkQuadrant(quad, t) {
  const centerX = 440;
  const colGutter = 24;
  const colLeft = quad.col === 0 ? CONTENT_LEFT : centerX + colGutter;
  const colRight = quad.col === 0 ? centerX - colGutter : CONTENT_RIGHT;
  const topY = quad.row === 0 ? 192 : 386;
  const textX = colLeft + 14;
  const descMaxPx = colRight - textX - 2;

  const headingY = topY + 24;
  const rows = quad.items
    .map((item, idx) => {
      const baseY = topY + 52 + idx * 52;
      const dotColor = t.langColors[item.lang] ?? t.langColors.Other;
      const safeDesc = truncateVisual(item.desc, descMaxPx, 11.8);
      const parts = [
        `    <circle cx="${colLeft + 3.8}" cy="${baseY - 4.2}" r="3.8" fill="${dotColor}" />`,
        `    <text x="${textX}" y="${baseY}" class="sans" font-size="13.5" font-weight="600" fill="${t.fg}">${escapeXml(item.name)}</text>`,
        `    <text x="${colRight}" y="${baseY}" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(item.stack)}</text>`,
        `    <text x="${textX}" y="${baseY + 18}" class="sans" font-size="11.8" font-weight="400" fill="${t.fgMuted}">${escapeXml(safeDesc)}</text>`,
      ];
      if (idx < quad.items.length - 1) {
        parts.push(
          `    <line x1="${colLeft}" y1="${baseY + 30}" x2="${colRight}" y2="${baseY + 30}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      }
      return parts.join('\n');
    })
    .join('\n');

  return `  <g>
    <text x="${colLeft}" y="${headingY}" class="sans" font-size="12" font-weight="600" fill="${t.fgSoft}">${escapeXml(quad.heading)}</text>
${rows}
  </g>`;
}

function renderProfileSvg(mode, data) {
  const t = THEMES[mode];
  const worksMarkup = WORK_QUADRANTS.map((quad) => renderWorkQuadrant(quad, t)).join('\n');

  // Zone 3 geometry: open 2-column split (vertical hairline at x=564)
  const splitX = 564;
  const writingRight = splitX - 24; // 540
  const stackLeft = splitX + 24; // 588
  const stackRight = CONTENT_RIGHT; // 876

  // Latest 5 blog posts (Left, verbatim RSS titles)
  const postRows = data.latestPosts
    .slice(0, MAX_RSS_POSTS)
    .map((post, idx) => {
      const baseY = 654 + idx * 41;
      const isLatest = idx === 0;
      const safeTitle = truncateVisual(post.title, writingRight - 82, 11.8);
      const lines = [
        `    <text x="${CONTENT_LEFT}" y="${baseY}" class="mono" font-size="11" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.terra : t.fgMuted}">${escapeXml(post.pubDate)}</text>`,
        `    <text x="80" y="${baseY}" class="sans" font-size="11.8" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.fg : t.fgSoft}">${escapeXml(safeTitle)}</text>`,
      ];
      if (idx < MAX_RSS_POSTS - 1) {
        lines.push(
          `    <line x1="${CONTENT_LEFT}" y1="${baseY + 17}" x2="${writingRight}" y2="${baseY + 17}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      }
      return lines.join('\n');
    })
    .join('\n');

  // Stacked language bar (Right)
  const barX = stackLeft;
  const barY = 640;
  const barW = stackRight - stackLeft; // 288
  const barH = 6;
  const segGap = 1.5;

  const segments = [
    ...data.topLanguages.map((lang) => ({
      share: lang.share,
      color: t.langColors[lang.name] ?? t.langColors.Other,
    })),
    ...(data.remainderShare > 0.004
      ? [{ share: data.remainderShare, color: t.langColors.Other }]
      : []),
  ];

  const usableW = barW - segGap * Math.max(0, segments.length - 1);
  let cursorX = barX;
  const stackedRects = segments
    .map((seg, idx) => {
      const isLast = idx === segments.length - 1;
      const w = isLast
        ? Math.max(2, barX + barW - cursorX)
        : Math.max(2, Number((usableW * seg.share).toFixed(2)));
      const rect = `      <rect x="${cursorX.toFixed(2)}" y="${barY}" width="${w.toFixed(2)}" height="${barH}" fill="${seg.color}" />`;
      cursorX += w + segGap;
      return rect;
    })
    .join('\n');

  // 6 tabular language rows
  const maxShare = Math.max(...data.topLanguages.map((l) => l.share), 0.01);
  const langRows = data.topLanguages
    .map((lang, idx) => {
      const baseY = 668 + idx * 21;
      const color = t.langColors[lang.name] ?? t.langColors.Other;
      const pctText = `${(lang.share * 100).toFixed(1)}%`;
      const repoText = `${lang.repoCount} ${lang.repoCount === 1 ? 'repo' : 'repos'}`;
      const miniFill = Math.max(5, Math.round(74 * (lang.share / maxShare)));
      return [
        `    <circle cx="${stackLeft + 3.8}" cy="${baseY - 4}" r="3.8" fill="${color}" />`,
        `    <text x="${stackLeft + 15}" y="${baseY}" class="sans" font-size="12.5" font-weight="600" fill="${t.fg}">${escapeXml(lang.name)}</text>`,
        `    <text x="${stackLeft + 96}" y="${baseY}" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(repoText)}</text>`,
        `    <rect x="${stackLeft + 152}" y="${baseY - 5.5}" width="74" height="4" rx="2" fill="${t.bgInset}" />`,
        `    <rect x="${stackLeft + 152}" y="${baseY - 5.5}" width="${miniFill}" height="4" rx="2" fill="${color}" />`,
        `    <text x="${stackRight}" y="${baseY}" text-anchor="end" class="mono" font-size="11.5" font-weight="500" fill="${t.fgSoft}">${escapeXml(pctText)}</text>`,
      ].join('\n');
    })
    .join('\n');

  const focusMarkup = FOCUS_LINES.map(
    (line, idx) =>
      `    <text x="${stackLeft}" y="${804 + idx * 17}" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(line)}</text>`,
  ).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SHEET_W}" height="${SHEET_H}" viewBox="0 0 ${SHEET_W} ${SHEET_H}" role="img" aria-label="zzqDeco — Full-Stack AI Engineer and Researcher Profile">
  <title>zzqDeco — Tech &amp; Life for Future</title>
  <style>
    .sans {
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", "Noto Sans", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", Helvetica, Arial, sans-serif;
    }
    .mono {
      font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace;
      font-variant-numeric: tabular-nums;
    }
  </style>
  <defs>
    <clipPath id="stack-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3" />
    </clipPath>
  </defs>

  <!-- Zone 1: Hero + Open Right-Hand Snapshot (transparent, native to GitHub README frame) -->
  <text x="${CONTENT_LEFT}" y="22" class="sans" font-size="12.5" font-weight="500" fill="${t.fgMuted}">Full-Stack AI Engineer &amp; Researcher<tspan dx="8" fill="${t.fgFaint}">·</tspan><tspan dx="8" fill="${t.fgMuted}">SENGINE.ai</tspan><tspan dx="8" fill="${t.fgFaint}">·</tspan><tspan dx="8" fill="${t.fgMuted}">Shenzhen, CN</tspan></text>
  <text x="${CONTENT_LEFT}" y="62" class="sans" font-size="30" font-weight="600" letter-spacing="-0.6" fill="${t.fg}">Tech &amp; Life for&#160;<tspan fill="${t.terra}">Future.</tspan></text>

  <line x1="${CONTENT_LEFT}" y1="84" x2="${CONTENT_LEFT}" y2="122" stroke="${t.terra}" stroke-width="2" />
  <text x="${CONTENT_LEFT + 14}" y="96" class="sans" font-size="13.5" font-weight="600" fill="${t.fgSoft}">Building only what I truly wanna build.</text>
  <text x="${CONTENT_LEFT + 14}" y="118" class="sans" font-size="12.2" font-weight="400" fill="${t.fgMuted}">Agentic RL, neural audio &amp; native workbenches, 3D vision, and retrieval systems.</text>

  <line x1="584" y1="12" x2="584" y2="128" stroke="${t.line}" stroke-width="1" />

  <text x="610" y="22" class="sans" font-size="12" font-weight="600" fill="${t.fgSoft}">Snapshot</text>
  <circle cx="${CONTENT_RIGHT - 3.5}" cy="18" r="3.2" fill="${t.terra}" />

  <text x="610" y="54" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Original repos</text>
  <text x="${CONTENT_RIGHT}" y="54" text-anchor="end" class="mono" font-size="13.5" font-weight="600" fill="${t.fg}">${escapeXml(data.originalRepoCount)}</text>
  <line x1="610" y1="66" x2="${CONTENT_RIGHT}" y2="66" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

  <text x="610" y="88" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Technical notes</text>
  <text x="${CONTENT_RIGHT}" y="88" text-anchor="end" class="mono" font-size="13.5" font-weight="600" fill="${t.fg}">${escapeXml(data.blogPostCount)}</text>
  <line x1="610" y1="100" x2="${CONTENT_RIGHT}" y2="100" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

  <text x="610" y="122" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Primary stack</text>
  <text x="${CONTENT_RIGHT}" y="122" text-anchor="end" class="sans" font-size="12" font-weight="600" fill="${t.terra}">Go · Swift · TS · Rust</text>

  <line x1="${CONTENT_LEFT}" y1="148" x2="${CONTENT_RIGHT}" y2="148" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 2: 01 Selected Works (Open 2x2 Architectural Grid) -->
  <text x="${CONTENT_LEFT}" y="178"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">01</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Selected Works</tspan></text>
  <text x="${CONTENT_RIGHT}" y="178" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Crafted from scratch</text>
  <line x1="${CONTENT_LEFT}" y1="192" x2="${CONTENT_RIGHT}" y2="192" stroke="${t.line}" stroke-width="1" />
  <line x1="440" y1="192" x2="440" y2="580" stroke="${t.line}" stroke-width="1" />
  <line x1="${CONTENT_LEFT}" y1="386" x2="${CONTENT_RIGHT}" y2="386" stroke="${t.line}" stroke-width="1" />

${worksMarkup}

  <line x1="${CONTENT_LEFT}" y1="580" x2="${CONTENT_RIGHT}" y2="580" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 3: Open 2-Column Split (02 Latest Writing & 03 Stack & Focus) -->
  <text x="${CONTENT_LEFT}" y="610"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">02</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Latest Writing</tspan></text>
  <text x="${writingRight}" y="610" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Synced via RSS</text>

  <text x="${stackLeft}" y="610"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">03</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Stack &amp; Focus</tspan></text>
  <text x="${stackRight}" y="610" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Non-fork bytes</text>

  <line x1="${CONTENT_LEFT}" y1="624" x2="${CONTENT_RIGHT}" y2="624" stroke="${t.line}" stroke-width="1" />
  <line x1="${splitX}" y1="580" x2="${splitX}" y2="832" stroke="${t.line}" stroke-width="1" />

  <g>
${postRows}
  </g>

  <g>
    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3" fill="${t.bgInset}" />
    <g clip-path="url(#stack-bar-clip)">
${stackedRects}
    </g>
${langRows}
    <line x1="${stackLeft}" y1="786" x2="${stackRight}" y2="786" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />
${focusMarkup}
  </g>

  <!-- Colophon Footer -->
  <line x1="${CONTENT_LEFT}" y1="832" x2="${CONTENT_RIGHT}" y2="832" stroke="${t.line}" stroke-width="1" />
  <text x="${CONTENT_LEFT}" y="857" class="mono" font-size="11.2"><tspan fill="${t.terra}" font-weight="600">$</tspan><tspan dx="6" fill="${t.fgSoft}">brew install zzqDeco/tap/llm2zeta</tspan></text>
  <text x="${CONTENT_RIGHT}" y="857" text-anchor="end" class="sans" font-size="12"><tspan fill="${t.fgSoft}" font-weight="500">zzqdeco.github.io</tspan><tspan dx="8" fill="${t.fgFaint}">·</tspan><tspan dx="8" fill="${t.terra}" font-weight="500">thermotics@icloud.com</tspan></text>
</svg>
`;
}

async function main() {
  const { rss, repos } = await loadProfileData();
  const data = { ...repos, ...rss };
  const lightSvg = renderProfileSvg('light', data);
  const darkSvg = renderProfileSvg('dark', data);

  await mkdir(ASSETS_DIR, { recursive: true });
  await Promise.all([
    writeFile(path.join(ASSETS_DIR, 'profile-light.svg'), lightSvg, 'utf8'),
    writeFile(path.join(ASSETS_DIR, 'profile-dark.svg'), darkSvg, 'utf8'),
    writeFile(CACHE_PATH, `${JSON.stringify({ rss, repos }, null, 2)}\n`, 'utf8'),
  ]);

  console.log(
    `[generate_cards] Generated Primer-styled profile SVGs (${SHEET_W}x${SHEET_H}, ${data.originalRepoCount} repos, ${data.blogPostCount} notes, ${data.latestPosts.length} latest posts, top: ${data.topLanguages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')})`,
  );
}

main().catch((error) => {
  console.error('[generate_cards] Fatal error:', error);
  process.exit(1);
});

#!/usr/bin/env node

import { execSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USERNAME = 'zzqDeco';
const PROFILE_REPO = 'zzqdeco';
const RSS_URL = 'https://zzqdeco.github.io/rss.xml';
const MAX_RSS_POSTS = 5;
const EXCLUDED_LANGS = new Set([
  'HTML',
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

const SHEET_W = 880;
const SHEET_H = 948;
const MARGIN_X = 36;
const CONTENT_LEFT = MARGIN_X;
const CONTENT_RIGHT = SHEET_W - MARGIN_X; // 844

const THEMES = {
  light: {
    bgCanvas: '#faf8f5',
    bgInset: '#f0ede8',
    fg: '#1c1917',
    fgSoft: '#44403c',
    fgMuted: '#78716c',
    fgFaint: '#a8a29e',
    line: '#e7e2dc',
    lineStrong: '#d6d0c8',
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
      C: '#78716c',
      Kotlin: '#8f3f71',
      Ruby: '#9d0006',
      Shell: '#427b58',
      Other: '#a8a29e',
    },
  },
  dark: {
    bgCanvas: '#161514',
    bgInset: '#201e1c',
    fg: '#e8e4e0',
    fgSoft: '#c9c3bd',
    fgMuted: '#8f8880',
    fgFaint: '#615b55',
    line: '#2e2b28',
    lineStrong: '#3d3935',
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
      C: '#8f8880',
      Kotlin: '#d3869b',
      Ruby: '#ea6962',
      Shell: '#89b482',
      Other: '#615b55',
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

const FALLBACK_POSTS = [
  {
    pubDate: '2026-12-13',
    link: 'https://zzqdeco.github.io/blog/tcp-udp-quic-transport-protocol-evolution-and-custom-protocol-design/',
    title: '从 TCP、UDP 到 QUIC：传输协议的设计演进与自建协议思考',
  },
  {
    pubDate: '2026-10-27',
    link: 'https://zzqdeco.github.io/blog/claude-code-hallucination-reduction-design-reading/',
    title: 'Claude Code 精读：工具证据、上下文工程与减少模型幻觉的设计',
  },
  {
    pubDate: '2026-08-24',
    link: 'https://zzqdeco.github.io/blog/trustmark-universal-watermarking-arbitrary-resolution-paper-reading/',
    title: 'TrustMark 论文精读：任意分辨率图像水印、频谱损失与可重水印工作流',
  },
  {
    pubDate: '2026-07-22',
    link: 'https://zzqdeco.github.io/blog/sufleca-cad-to-image-alignment-feature-learning-paper-reading/',
    title: 'SUFLECA 论文精读：大规模 NOC 特征学习、几何一致匹配与零样本 CAD 对齐',
  },
  {
    pubDate: '2026-07-20',
    link: 'https://zzqdeco.github.io/blog/neo4j-graph-database-cypher-storage-engine-source-reading/',
    title: 'Neo4j 源码精读：属性图、Cypher 查询引擎、事务存储与图数据库工程',
  },
];

const FALLBACK_STATS = {
  originalRepoCount: 28,
  blogPostCount: 36,
  latestPosts: FALLBACK_POSTS,
  topLanguages: [
    { name: 'Go', bytes: 11496894, share: 0.278, repoCount: 6 },
    { name: 'Swift', bytes: 10371947, share: 0.251, repoCount: 4 },
    { name: 'TypeScript', bytes: 7479597, share: 0.181, repoCount: 5 },
    { name: 'Rust', bytes: 5937358, share: 0.144, repoCount: 3 },
    { name: 'Python', bytes: 2010877, share: 0.063, repoCount: 4 },
    { name: 'Zig', bytes: 765655, share: 0.019, repoCount: 2 },
  ],
  remainderShare: 0.064,
};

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

  const topSix = sorted.slice(0, 6).map((item) => ({
    ...item,
    share: item.bytes / totalBytes,
  }));
  const topSum = topSix.reduce((sum, item) => sum + item.share, 0);
  const remainderShare = Math.max(0, 1 - topSum);

  return {
    originalRepoCount: repos.length,
    topLanguages: topSix,
    remainderShare,
  };
}

async function fetchRepoStatsGraphQL(token) {
  const query = `
    query ($login: String!) {
      user(login: $login) {
        repositories(first: 100, ownerAffiliations: OWNER, privacy: PUBLIC, isFork: false) {
          nodes {
            name
            primaryLanguage {
              name
            }
            languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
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

  const response = await fetchWithTimeout('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'zzqDeco-profile-generator',
    },
    body: JSON.stringify({ query, variables: { login: USERNAME } }),
  });

  if (!response.ok) {
    throw new Error(`GraphQL HTTP ${response.status}`);
  }

  const payload = await response.json();
  const nodes = payload?.data?.user?.repositories?.nodes;
  if (!Array.isArray(nodes)) {
    throw new Error('Unexpected GraphQL response payload');
  }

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

  const reposResp = await fetchWithTimeout(
    `https://api.github.com/users/${USERNAME}/repos?type=owner&per_page=100`,
    { headers },
  );
  if (!reposResp.ok) {
    throw new Error(`REST repos HTTP ${reposResp.status}`);
  }

  const allRepos = await reposResp.json();
  const originalRepos = allRepos.filter(
    (repo) => !repo.fork && !repo.private && repo.name.toLowerCase() !== PROFILE_REPO,
  );

  const enriched = await Promise.all(
    originalRepos.map(async (repo) => {
      try {
        const langResp = await fetchWithTimeout(repo.languages_url, { headers });
        if (!langResp.ok) {
          throw new Error(`Lang HTTP ${langResp.status}`);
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
      } catch {
        return {
          name: repo.name,
          primaryLanguage: repo.language ?? null,
          languages: [],
        };
      }
    }),
  );

  return aggregateRepoNodes(enriched);
}

async function fetchRssData() {
  try {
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
  } catch (error) {
    console.warn(`[generate_cards] RSS fallback (${error.message})`);
    return {
      blogPostCount: FALLBACK_STATS.blogPostCount,
      latestPosts: FALLBACK_STATS.latestPosts,
    };
  }
}

async function loadProfileData() {
  const token = resolveGitHubToken();
  const rssData = await fetchRssData();

  if (token) {
    try {
      const repoStats = await fetchRepoStatsGraphQL(token);
      return { ...repoStats, ...rssData };
    } catch (error) {
      console.warn(`[generate_cards] GraphQL fallback to REST (${error.message})`);
    }
  }

  try {
    const repoStats = await fetchRepoStatsREST(token);
    return { ...repoStats, ...rssData };
  } catch (error) {
    console.warn(`[generate_cards] REST fallback to defaults (${error.message})`);
    return { ...FALLBACK_STATS, ...rssData };
  }
}

function renderWorkQuadrant(quad, t) {
  const centerX = 440;
  const colGutter = 24;
  const colLeft = quad.col === 0 ? CONTENT_LEFT : centerX + colGutter;
  const colRight = quad.col === 0 ? centerX - colGutter : CONTENT_RIGHT;
  const topY = quad.row === 0 ? 260 : 454;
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

  // Zone 3 geometry: open 2-column split (vertical hairline at x=544)
  const splitX = 544;
  const writingRight = splitX - 24; // 520
  const stackLeft = splitX + 24; // 568
  const stackRight = CONTENT_RIGHT; // 844

  // Latest 5 blog posts (Left, verbatim RSS titles)
  const postRows = data.latestPosts
    .slice(0, MAX_RSS_POSTS)
    .map((post, idx) => {
      const baseY = 722 + idx * 41;
      const isLatest = idx === 0;
      const safeTitle = truncateVisual(post.title, writingRight - 110, 11.8);
      const lines = [
        `    <text x="${CONTENT_LEFT}" y="${baseY}" class="mono" font-size="11" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.terra : t.fgMuted}">${escapeXml(post.pubDate)}</text>`,
        `    <text x="110" y="${baseY}" class="sans" font-size="11.8" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.fg : t.fgSoft}">${escapeXml(safeTitle)}</text>`,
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
  const barY = 708;
  const barW = stackRight - stackLeft; // 276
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
      const baseY = 736 + idx * 21;
      const color = t.langColors[lang.name] ?? t.langColors.Other;
      const pctText = `${(lang.share * 100).toFixed(1)}%`;
      const repoText = `${lang.repoCount} ${lang.repoCount === 1 ? 'repo' : 'repos'}`;
      const miniFill = Math.max(5, Math.round(68 * (lang.share / maxShare)));
      return [
        `    <circle cx="${stackLeft + 3.8}" cy="${baseY - 4}" r="3.8" fill="${color}" />`,
        `    <text x="${stackLeft + 15}" y="${baseY}" class="sans" font-size="12.5" font-weight="600" fill="${t.fg}">${escapeXml(lang.name)}</text>`,
        `    <text x="${stackLeft + 94}" y="${baseY}" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(repoText)}</text>`,
        `    <rect x="${stackLeft + 148}" y="${baseY - 5.5}" width="68" height="4" rx="2" fill="${t.bgInset}" />`,
        `    <rect x="${stackLeft + 148}" y="${baseY - 5.5}" width="${miniFill}" height="4" rx="2" fill="${color}" />`,
        `    <text x="${stackRight}" y="${baseY}" text-anchor="end" class="mono" font-size="11.5" font-weight="500" fill="${t.fgSoft}">${escapeXml(pctText)}</text>`,
      ].join('\n');
    })
    .join('\n');

  const focusMarkup = FOCUS_LINES.map(
    (line, idx) =>
      `    <text x="${stackLeft}" y="${873 + idx * 17}" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(line)}</text>`,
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
    <clipPath id="sheet-clip">
      <rect x="0.5" y="0.5" width="${SHEET_W - 1}" height="${SHEET_H - 1}" rx="10" />
    </clipPath>
    <clipPath id="stack-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3" />
    </clipPath>
  </defs>

  <!-- Pure open warm canvas -->
  <g clip-path="url(#sheet-clip)">
    <rect x="0" y="0" width="${SHEET_W}" height="${SHEET_H}" fill="${t.bgCanvas}" />
  </g>

  <!-- Masthead -->
  <text x="${CONTENT_LEFT}" y="33"><tspan class="mono" font-size="11.5" fill="${t.terra}" font-weight="600">$ whoami</tspan><tspan dx="8" class="sans" font-size="12" fill="${t.fgFaint}">/</tspan><tspan dx="8" class="sans" font-size="12.5" fill="${t.fg}" font-weight="600">@zzqDeco</tspan></text>
  <text x="${CONTENT_RIGHT}" y="33" text-anchor="end" class="sans" font-size="12"><tspan fill="${t.fgMuted}">SENGINE.ai</tspan><tspan dx="7" fill="${t.fgFaint}">·</tspan><tspan dx="7" fill="${t.fgMuted}">Shenzhen, CN</tspan><tspan dx="7" fill="${t.fgFaint}">·</tspan><tspan dx="7" fill="${t.fgSoft}" font-weight="500">zzqdeco.github.io</tspan><tspan dx="7" fill="${t.fgFaint}">·</tspan><tspan dx="7" fill="${t.terra}" font-weight="500">thermotics@icloud.com</tspan></text>
  <line x1="${CONTENT_LEFT}" y1="52" x2="${CONTENT_RIGHT}" y2="52" stroke="${t.line}" stroke-width="1" />
  <line x1="${CONTENT_LEFT}" y1="52" x2="${CONTENT_LEFT + 36}" y2="52" stroke="${t.terra}" stroke-width="2" />

  <!-- Zone 1: Hero + Open Right-Hand Snapshot -->
  <text x="${CONTENT_LEFT}" y="88" class="sans" font-size="12.5" font-weight="500" fill="${t.fgMuted}">Full-Stack AI Engineer &amp; Researcher</text>
  <text x="${CONTENT_LEFT}" y="128" class="sans" font-size="30" font-weight="600" letter-spacing="-0.6" fill="${t.fg}">Tech &amp; Life for&#160;<tspan fill="${t.terra}">Future.</tspan></text>

  <line x1="${CONTENT_LEFT}" y1="150" x2="${CONTENT_LEFT}" y2="188" stroke="${t.terra}" stroke-width="2" />
  <text x="${CONTENT_LEFT + 14}" y="162" class="sans" font-size="13.5" font-weight="600" fill="${t.fgSoft}">Building only what I truly wanna build.</text>
  <text x="${CONTENT_LEFT + 14}" y="184" class="sans" font-size="12.2" font-weight="400" fill="${t.fgMuted}">Agentic RL, neural audio &amp; native workbenches, 3D vision, and retrieval systems.</text>

  <line x1="564" y1="78" x2="564" y2="194" stroke="${t.line}" stroke-width="1" />

  <text x="590" y="88" class="sans" font-size="12" font-weight="600" fill="${t.fgSoft}">Snapshot</text>
  <circle cx="${CONTENT_RIGHT - 3.5}" cy="84" r="3.2" fill="${t.terra}" />

  <text x="590" y="120" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Original repos</text>
  <text x="${CONTENT_RIGHT}" y="120" text-anchor="end" class="mono" font-size="13.5" font-weight="600" fill="${t.fg}">${escapeXml(data.originalRepoCount)}</text>
  <line x1="590" y1="132" x2="${CONTENT_RIGHT}" y2="132" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

  <text x="590" y="154" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Technical notes</text>
  <text x="${CONTENT_RIGHT}" y="154" text-anchor="end" class="mono" font-size="13.5" font-weight="600" fill="${t.fg}">${escapeXml(data.blogPostCount)}</text>
  <line x1="590" y1="166" x2="${CONTENT_RIGHT}" y2="166" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

  <text x="590" y="188" class="sans" font-size="12" font-weight="400" fill="${t.fgMuted}">Primary stack</text>
  <text x="${CONTENT_RIGHT}" y="188" text-anchor="end" class="sans" font-size="12" font-weight="600" fill="${t.terra}">Go · Swift · TS · Rust</text>

  <line x1="${CONTENT_LEFT}" y1="216" x2="${CONTENT_RIGHT}" y2="216" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 2: 01 Selected Works (Open 2x2 Architectural Grid) -->
  <text x="${CONTENT_LEFT}" y="246"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">01</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Selected Works</tspan></text>
  <text x="${CONTENT_RIGHT}" y="246" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Crafted from scratch</text>
  <line x1="${CONTENT_LEFT}" y1="260" x2="${CONTENT_RIGHT}" y2="260" stroke="${t.line}" stroke-width="1" />
  <line x1="440" y1="260" x2="440" y2="648" stroke="${t.line}" stroke-width="1" />
  <line x1="${CONTENT_LEFT}" y1="454" x2="${CONTENT_RIGHT}" y2="454" stroke="${t.line}" stroke-width="1" />

${worksMarkup}

  <line x1="${CONTENT_LEFT}" y1="648" x2="${CONTENT_RIGHT}" y2="648" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 3: Open 2-Column Split (02 Latest Writing & 03 Stack & Focus) -->
  <text x="${CONTENT_LEFT}" y="678"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">02</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Latest Writing</tspan></text>
  <text x="${writingRight}" y="678" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Synced via RSS</text>

  <text x="${stackLeft}" y="678"><tspan class="mono" font-size="11.5" font-weight="600" fill="${t.terra}">03</tspan><tspan dx="8" class="sans" font-size="14" font-weight="600" fill="${t.fg}">Stack &amp; Focus</tspan></text>
  <text x="${stackRight}" y="678" text-anchor="end" class="sans" font-size="11.5" font-weight="400" fill="${t.fgMuted}">Non-fork bytes</text>

  <line x1="${CONTENT_LEFT}" y1="692" x2="${CONTENT_RIGHT}" y2="692" stroke="${t.line}" stroke-width="1" />
  <line x1="${splitX}" y1="648" x2="${splitX}" y2="904" stroke="${t.line}" stroke-width="1" />

  <g>
${postRows}
  </g>

  <g>
    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="3" fill="${t.bgInset}" />
    <g clip-path="url(#stack-bar-clip)">
${stackedRects}
    </g>
${langRows}
    <line x1="${stackLeft}" y1="854" x2="${stackRight}" y2="854" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />
${focusMarkup}
  </g>

  <!-- Colophon Footer -->
  <line x1="${CONTENT_LEFT}" y1="904" x2="${CONTENT_RIGHT}" y2="904" stroke="${t.line}" stroke-width="1" />
  <text x="${CONTENT_LEFT}" y="930" class="mono" font-size="11.2"><tspan fill="${t.terra}" font-weight="600">$</tspan><tspan dx="6" fill="${t.fgSoft}">brew install zzqDeco/tap/llm2zeta</tspan></text>
  <text x="${CONTENT_RIGHT}" y="930" text-anchor="end" class="sans" font-size="12"><tspan fill="${t.fgSoft}" font-weight="500">zzqdeco.github.io</tspan><tspan dx="8" fill="${t.fgFaint}">·</tspan><tspan dx="8" fill="${t.terra}" font-weight="500">thermotics@icloud.com</tspan></text>

  <!-- Subtle outer sheet border -->
  <rect x="0.5" y="0.5" width="${SHEET_W - 1}" height="${SHEET_H - 1}" rx="10" fill="none" stroke="${t.lineStrong}" stroke-width="1" />
</svg>
`;
}

async function main() {
  const data = await loadProfileData();
  const lightSvg = renderProfileSvg('light', data);
  const darkSvg = renderProfileSvg('dark', data);

  await mkdir(ASSETS_DIR, { recursive: true });
  await Promise.all([
    writeFile(path.join(ASSETS_DIR, 'profile-light.svg'), lightSvg, 'utf8'),
    writeFile(path.join(ASSETS_DIR, 'profile-dark.svg'), darkSvg, 'utf8'),
  ]);

  console.log(
    `[generate_cards] Generated Primer-styled profile SVGs (${SHEET_W}x${SHEET_H}, ${data.originalRepoCount} repos, ${data.blogPostCount} notes, ${data.latestPosts.length} latest posts, top: ${data.topLanguages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')})`,
  );
}

main().catch((error) => {
  console.error('[generate_cards] Fatal error:', error);
  process.exit(1);
});

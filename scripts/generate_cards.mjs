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

const THEMES = {
  light: {
    bgCanvas: '#f6f3ee',
    bgMasthead: '#eee9e1',
    bgCard: '#fffdfa',
    bgInset: '#f1ece4',
    fg: '#1c1917',
    fgSoft: '#44403c',
    fgMuted: '#78716c',
    fgFaint: '#a19a92',
    line: '#e5dfd7',
    lineStrong: '#d5cec4',
    terra: '#9a3412',
    terraSoft: '#f6ebe5',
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
    bgCanvas: '#141312',
    bgMasthead: '#1a1817',
    bgCard: '#1c1a18',
    bgInset: '#25221f',
    fg: '#ece8e3',
    fgSoft: '#cbc5be',
    fgMuted: '#918a82',
    fgFaint: '#68625c',
    line: '#2b2825',
    lineStrong: '#3a3531',
    terra: '#e3986d',
    terraSoft: '#281f1a',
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

const WORK_CARDS = [
  {
    x: 32,
    y: 268,
    titleCn: '音视频与创作工作台',
    titleEn: 'CREATIVE WORKBENCHES',
    items: [
      {
        name: 'Viva',
        stack: 'Rust · GPUI · CoreAI',
        desc: 'macOS 原生 Agent 驱动视频剪辑与创作工作台',
      },
      {
        name: 'Tacet',
        stack: 'Rust · GPUI',
        desc: '实时 WYSIWYM 乐谱编辑器与进程外合成器协议 (TSP)',
      },
      {
        name: 'singee',
        stack: 'SwiftUI · Rust',
        desc: '低延迟返听、AI 人声分离与即兴安全修音录音室',
      },
    ],
  },
  {
    x: 448,
    y: 268,
    titleCn: '原生效率与架构画布',
    titleEn: 'NATIVE & VISUAL APPS',
    items: [
      {
        name: 'Unfurl',
        stack: 'TypeScript · 120fps',
        desc: '基于 LikeC4 模型的 120fps 原地展开式软件架构画布',
      },
      {
        name: 'KnowType',
        stack: 'Swift · macOS',
        desc: 'macOS 原生中英混合 AI 智能输入法',
      },
      {
        name: 'OneReader',
        stack: 'Swift · Apple',
        desc: '支持快照归档与证据溯源 AI 阅读路径的全平台阅读器',
      },
    ],
  },
  {
    x: 32,
    y: 480,
    titleCn: 'Agent 系统与研发基建',
    titleEn: 'AGENTIC INFRA & CLI',
    items: [
      {
        name: 'teamie',
        stack: 'Go · CloudWeGo',
        desc: 'Agent 原生 IM 平台（含狼人杀 / 阿瓦隆人机同局博弈）',
      },
      {
        name: 'llm2zeta',
        stack: 'Go · Homebrew',
        desc: '连接 Zed Edit Predictions (Zeta) 与通用 LLM 桥接层',
      },
      {
        name: 'starxo · knote · shadiff',
        stack: 'Go',
        desc: 'AI 编码桌面沙箱 · 本地知识 TUI · 影子流量语义比对',
      },
    ],
  },
  {
    x: 448,
    y: 480,
    titleCn: '闲暇小玩具',
    titleEn: 'SIDE TOYS',
    items: [
      {
        name: 'shards-and-silver',
        stack: 'Zig · Vulkan · Jolt',
        desc: '从零手搓的 Zig + Vulkan 3D 渲染与物理沙盒小玩具',
      },
      {
        name: 'zaggy',
        stack: 'Zig',
        desc: '纯 Zig 从零编写的迷你传送带与逻辑工厂小游戏',
      },
      {
        name: 'drop2empire',
        stack: 'TypeScript',
        desc: '滴水成城 — 网页增量策略、现货撮合与图博弈小游戏',
      },
    ],
  },
];

const FOCUS_PILLS = [
  { x: 546, y: 918, label: 'Agent & Multi-Turn RL' },
  { x: 692, y: 918, label: '3D Vision & Scene Gen' },
  { x: 546, y: 948, label: 'Neural Audio & GPUI' },
  { x: 692, y: 948, label: 'Retrieval & Ranking' },
];

const FALLBACK_POSTS = [
  {
    pubDate: '2026-12-13',
    title: '从 TCP、UDP 到 QUIC：传输协议的设计演进与自建协议思考',
  },
  {
    pubDate: '2026-10-27',
    title: 'Claude Code 精读：工具证据、上下文工程与减少模型幻觉的设计',
  },
  {
    pubDate: '2026-08-24',
    title: 'TrustMark 论文精读：任意分辨率图像水印、频谱损失与可重水印工作流',
  },
  {
    pubDate: '2026-07-22',
    title: 'SUFLECA 论文精读：大规模 NOC 特征学习、几何一致匹配与零样本 CAD 对齐',
  },
  {
    pubDate: '2026-07-20',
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
  if (/[A-ZWM]/.test(ch)) {
    return fontSize * 0.68;
  }
  if (/[ilI1.,:;|' ]/.test(ch)) {
    return fontSize * 0.34;
  }
  return fontSize * 0.56;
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
  const ellipsisW = fontSize * 0.9;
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
  return `${out.replace(/[\s，、：:·—-]+$/, '')}…`;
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

function renderWorkCard(card, t) {
  const { x: cx, y: cy, titleCn, titleEn, items } = card;
  const cardW = 400;
  const cardH = 196;

  const rows = items
    .map((item, idx) => {
      const rowY = cy + 42 + idx * 50;
      const pillW = Math.round(item.stack.length * 6.35 + 16);
      const pillX = cx + cardW - 18 - pillW;
      const parts = [
        `    <text x="${cx + 18}" y="${rowY + 17}" class="mono" font-size="12.5" font-weight="700" fill="${t.fg}">${escapeXml(item.name)}</text>`,
        `    <rect x="${pillX}" y="${rowY + 4}" width="${pillW}" height="18" rx="4" fill="${t.bgInset}" stroke="${t.line}" stroke-width="1" />`,
        `    <text x="${pillX + pillW / 2}" y="${rowY + 16.5}" text-anchor="middle" class="mono" font-size="10" font-weight="500" fill="${t.fgSoft}">${escapeXml(item.stack)}</text>`,
        `    <text x="${cx + 18}" y="${rowY + 36}" class="ui" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(item.desc)}</text>`,
      ];
      if (idx < items.length - 1) {
        parts.push(
          `    <line x1="${cx + 18}" y1="${rowY + 46}" x2="${cx + cardW - 18}" y2="${rowY + 46}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      }
      return parts.join('\n');
    })
    .join('\n');

  return `  <g>
    <rect x="${cx}" y="${cy}" width="${cardW}" height="${cardH}" rx="8" fill="${t.bgCard}" stroke="${t.line}" stroke-width="1" />
    <rect x="${cx + 18}" y="${cy + 14}" width="3" height="12" rx="1.5" fill="${t.terra}" />
    <text x="${cx + 28}" y="${cy + 24}" class="ui" font-size="12.5" font-weight="700" fill="${t.fg}">${escapeXml(titleCn)}</text>
    <text x="${cx + cardW - 18}" y="${cy + 24}" text-anchor="end" class="mono" font-size="9.5" font-weight="600" letter-spacing="0.8" fill="${t.fgFaint}">${escapeXml(titleEn)}</text>
    <line x1="${cx + 18}" y1="${cy + 36}" x2="${cx + cardW - 18}" y2="${cy + 36}" stroke="${t.line}" stroke-width="1" />
${rows}
  </g>`;
}

function renderProfileSvg(mode, data) {
  const t = THEMES[mode];
  const cardsMarkup = WORK_CARDS.map((card) => renderWorkCard(card, t)).join('\n');

  // Latest 5 blog posts (Left Bottom Panel)
  const postRows = data.latestPosts
    .slice(0, MAX_RSS_POSTS)
    .map((post, idx) => {
      const baseY = 769 + idx * 47;
      const isLatest = idx === 0;
      const safeTitle = truncateVisual(post.title, 366, 11.8);
      const lines = [
        `    <text x="50" y="${baseY}" class="mono" font-size="10.5" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.terra : t.fgFaint}">${escapeXml(post.pubDate)}</text>`,
        `    <text x="128" y="${baseY}" class="ui" font-size="11.8" font-weight="${isLatest ? '600' : '400'}" fill="${isLatest ? t.fg : t.fgSoft}">${escapeXml(safeTitle)}</text>`,
      ];
      if (idx < MAX_RSS_POSTS - 1) {
        lines.push(
          `    <line x1="50" y1="${baseY + 18}" x2="494" y2="${baseY + 18}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      }
      return lines.join('\n');
    })
    .join('\n');

  // Stacked language bar (Right Bottom Panel)
  const barX = 546;
  const barY = 754;
  const barW = 284;
  const barH = 8;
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

  // 6 language rows
  const maxShare = Math.max(...data.topLanguages.map((l) => l.share), 0.01);
  const langRows = data.topLanguages
    .map((lang, idx) => {
      const baseY = 782 + idx * 21;
      const color = t.langColors[lang.name] ?? t.langColors.Other;
      const pctText = `${(lang.share * 100).toFixed(1)}%`;
      const repoText = `${lang.repoCount} ${lang.repoCount === 1 ? 'repo' : 'repos'}`;
      const miniFill = Math.max(6, Math.round(72 * (lang.share / maxShare)));
      return [
        `    <circle cx="551" cy="${baseY - 4}" r="4" fill="${color}" />`,
        `    <text x="562" y="${baseY}" class="mono" font-size="11.5" font-weight="700" fill="${t.fg}">${escapeXml(lang.name)}</text>`,
        `    <text x="644" y="${baseY}" class="mono" font-size="10.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(repoText)}</text>`,
        `    <rect x="702" y="${baseY - 6}" width="72" height="4" rx="2" fill="${t.bgInset}" />`,
        `    <rect x="702" y="${baseY - 6}" width="${miniFill}" height="4" rx="2" fill="${color}" />`,
        `    <text x="830" y="${baseY}" text-anchor="end" class="mono" font-size="11" font-weight="500" fill="${t.fgSoft}">${escapeXml(pctText)}</text>`,
      ].join('\n');
    })
    .join('\n');

  // 2x2 Focus pills
  const focusMarkup = FOCUS_PILLS.map((pill) =>
    [
      `    <rect x="${pill.x}" y="${pill.y}" width="138" height="22" rx="4" fill="${t.bgInset}" stroke="${t.line}" stroke-width="1" />`,
      `    <text x="${pill.x + 69}" y="${pill.y + 14.5}" text-anchor="middle" class="mono" font-size="9.8" font-weight="500" fill="${t.fgSoft}">${escapeXml(pill.label)}</text>`,
    ].join('\n'),
  ).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="1048" viewBox="0 0 880 1048" role="img" aria-label="zzqDeco — Full-Stack AI Engineer and Researcher Profile">
  <title>zzqDeco — Tech &amp; Life for Future</title>
  <style>
    .ui { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, 'SFMono-Regular', 'SF Mono', Menlo, Monaco, Consolas, monospace; }
  </style>
  <defs>
    <clipPath id="sheet-clip">
      <rect x="0.5" y="0.5" width="879" height="1047" rx="12" />
    </clipPath>
    <clipPath id="stack-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="4" />
    </clipPath>
  </defs>

  <!-- Unified sheet canvas & masthead -->
  <g clip-path="url(#sheet-clip)">
    <rect x="0" y="0" width="880" height="1048" fill="${t.bgCanvas}" />
    <rect x="0" y="0" width="880" height="40" fill="${t.bgMasthead}" />
    <line x1="0" y1="40" x2="880" y2="40" stroke="${t.line}" stroke-width="1" />
  </g>

  <!-- Masthead content -->
  <text x="32" y="25" class="mono" font-size="11.5"><tspan fill="${t.terra}" font-weight="700">$ whoami</tspan><tspan dx="8" fill="${t.fgFaint}">/</tspan><tspan dx="8" fill="${t.fg}" font-weight="600">@zzqDeco</tspan></text>
  <text x="848" y="25" text-anchor="end" class="mono" font-size="11"><tspan fill="${t.fgMuted}">SENGINE.AI · SHENZHEN</tspan><tspan dx="10" fill="${t.fgFaint}">·</tspan><tspan dx="10" fill="${t.fgSoft}">zzqdeco.github.io</tspan><tspan dx="10" fill="${t.fgFaint}">·</tspan><tspan dx="10" fill="${t.terra}">thermotics@icloud.com</tspan></text>

  <!-- Zone 1: Hero & Inspector Snapshot -->
  <line x1="32" y1="70" x2="52" y2="70" stroke="${t.terra}" stroke-width="1.5" />
  <text x="62" y="74" class="mono" font-size="10.5" font-weight="600" letter-spacing="1.4" fill="${t.fgMuted}">FULL-STACK AI ENGINEER &amp; RESEARCHER</text>

  <text x="32" y="122" class="ui" font-size="38" font-weight="700" letter-spacing="-1.1" fill="${t.fg}">Tech &amp; Life for&#160;<tspan fill="${t.terra}">Future.</tspan></text>

  <line x1="32" y1="142" x2="32" y2="196" stroke="${t.terra}" stroke-width="2" />
  <text x="48" y="159" class="ui" font-size="13.5" font-weight="600" fill="${t.fgSoft}">Building only what I truly wanna build.</text>
  <text x="48" y="183" class="ui" font-size="12.5" font-weight="400" fill="${t.fgMuted}">从工作开始重新记录自己 — 专注 Agentic RL、神经音频与原生桌面工具、3D 生成与推荐检索。</text>

  <!-- Right Inspector Mini-Card -->
  <g>
    <rect x="604" y="62" width="244" height="138" rx="8" fill="${t.bgCard}" stroke="${t.line}" stroke-width="1" />
    <text x="622" y="85" class="mono" font-size="10" font-weight="600" letter-spacing="1.2" fill="${t.fgMuted}">PROFILE SNAPSHOT</text>
    <circle cx="828" cy="81" r="3.5" fill="${t.terra}" />
    <line x1="620" y1="96" x2="832" y2="96" stroke="${t.line}" stroke-width="1" />

    <text x="622" y="118" class="mono" font-size="10.5" fill="${t.fgMuted}">ORIGINAL REPOS</text>
    <text x="832" y="118" text-anchor="end" class="mono" font-size="13" font-weight="700" fill="${t.fg}">${escapeXml(data.originalRepoCount)}</text>
    <line x1="620" y1="128" x2="832" y2="128" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

    <text x="622" y="148" class="mono" font-size="10.5" fill="${t.fgMuted}">DEEP NOTES</text>
    <text x="832" y="148" text-anchor="end" class="mono" font-size="13" font-weight="700" fill="${t.fg}">${escapeXml(data.blogPostCount)}</text>
    <line x1="620" y1="158" x2="832" y2="158" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />

    <text x="622" y="178" class="mono" font-size="10.5" fill="${t.fgMuted}">STACK</text>
    <text x="832" y="178" text-anchor="end" class="mono" font-size="10" font-weight="600" fill="${t.terra}">Go · Swift · TS · Rust</text>
  </g>

  <line x1="32" y1="222" x2="848" y2="222" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 2: 01 / Selected Works (2x2 Bento Grid) -->
  <line x1="32" y1="248" x2="52" y2="248" stroke="${t.terra}" stroke-width="1.5" />
  <text x="62" y="252"><tspan class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.terra}">01 /</tspan><tspan dx="6" class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.fg}">SELECTED WORKS</tspan><tspan dx="10" class="ui" font-size="12" font-weight="500" fill="${t.fgMuted}">代表作品与小玩具</tspan></text>
  <text x="848" y="252" text-anchor="end" class="mono" font-size="10.5" letter-spacing="1.0" fill="${t.fgFaint}">CRAFTED FROM SCRATCH</text>

${cardsMarkup}

  <line x1="32" y1="694" x2="848" y2="694" stroke="${t.line}" stroke-width="1" />

  <!-- Zone 3 Left: 02 / Latest Writing -->
  <line x1="32" y1="718" x2="52" y2="718" stroke="${t.terra}" stroke-width="1.5" />
  <text x="62" y="722"><tspan class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.terra}">02 /</tspan><tspan dx="6" class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.fg}">LATEST WRITING</tspan><tspan dx="10" class="ui" font-size="12" font-weight="500" fill="${t.fgMuted}">博客最新精读</tspan></text>
  <text x="512" y="722" text-anchor="end" class="mono" font-size="10" letter-spacing="0.8" fill="${t.fgFaint}">RSS AUTO-SYNC</text>

  <g>
    <rect x="32" y="736" width="480" height="252" rx="8" fill="${t.bgCard}" stroke="${t.line}" stroke-width="1" />
${postRows}
  </g>

  <!-- Zone 3 Right: 03 / Stack & Focus -->
  <line x1="528" y1="718" x2="548" y2="718" stroke="${t.terra}" stroke-width="1.5" />
  <text x="558" y="722"><tspan class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.terra}">03 /</tspan><tspan dx="6" class="mono" font-size="11" font-weight="700" letter-spacing="1.2" fill="${t.fg}">STACK &amp; FOCUS</tspan></text>
  <text x="848" y="722" text-anchor="end" class="mono" font-size="10" letter-spacing="0.8" fill="${t.fgFaint}">NON-FORK</text>

  <g>
    <rect x="528" y="736" width="320" height="252" rx="8" fill="${t.bgCard}" stroke="${t.line}" stroke-width="1" />
    <rect x="${barX}" y="${barY}" width="${barW}" height="${barH}" rx="4" fill="${t.bgInset}" />
    <g clip-path="url(#stack-bar-clip)">
${stackedRects}
    </g>
${langRows}
    <line x1="546" y1="904" x2="830" y2="904" stroke="${t.line}" stroke-width="1" />
${focusMarkup}
  </g>

  <!-- Zone 4: Colophon -->
  <line x1="32" y1="1006" x2="848" y2="1006" stroke="${t.line}" stroke-width="1" />
  <text x="32" y="1031" class="mono" font-size="11"><tspan fill="${t.terra}" font-weight="700">$</tspan><tspan dx="6" fill="${t.fgSoft}">brew install zzqDeco/tap/llm2zeta</tspan></text>
  <text x="848" y="1031" text-anchor="end" class="mono" font-size="11"><tspan fill="${t.fgSoft}">zzqdeco.github.io</tspan><tspan dx="8" fill="${t.fgFaint}">·</tspan><tspan dx="8" fill="${t.fgMuted}">thermotics@icloud.com</tspan></text>

  <!-- Crisp outer border -->
  <rect x="0.5" y="0.5" width="879" height="1047" rx="12" fill="none" stroke="${t.lineStrong}" stroke-width="1" />
</svg>
`;
}

async function main() {
  const data = await loadProfileData();
  await mkdir(ASSETS_DIR, { recursive: true });

  await Promise.all([
    writeFile(path.join(ASSETS_DIR, 'profile-light.svg'), renderProfileSvg('light', data), 'utf8'),
    writeFile(path.join(ASSETS_DIR, 'profile-dark.svg'), renderProfileSvg('dark', data), 'utf8'),
  ]);

  console.log(
    `[generate_cards] Generated unified profile SVGs (${data.originalRepoCount} repos, ${data.blogPostCount} notes, ${data.latestPosts.length} latest posts, top: ${data.topLanguages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')})`,
  );
}

main().catch((error) => {
  console.error('[generate_cards] Fatal error:', error);
  process.exit(1);
});

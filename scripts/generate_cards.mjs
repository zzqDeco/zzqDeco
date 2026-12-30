#!/usr/bin/env node

import { execSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const USERNAME = 'zzqDeco';
const PROFILE_REPO = 'zzqdeco';
const RSS_URL = 'https://zzqdeco.github.io/rss.xml';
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
    bgCanvas: '#faf8f5',
    bgPanel: '#fffdfa',
    bgInset: '#f0ede8',
    fg: '#1c1917',
    fgSoft: '#44403c',
    fgMuted: '#78716c',
    fgFaint: '#a8a29e',
    line: '#e7e2dc',
    lineStrong: '#d6d0c8',
    terra: '#9a3412',
    terraSoft: '#f4eae4',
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
    bgPanel: '#1c1a19',
    bgInset: '#221f1d',
    fg: '#e8e4e0',
    fgSoft: '#c9c3bd',
    fgMuted: '#8f8880',
    fgFaint: '#615b55',
    line: '#2e2b28',
    lineStrong: '#3d3935',
    terra: '#e3986d',
    terraSoft: '#261e1a',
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

const FOCUS_ITEMS = [
  {
    title: 'Agent & Multi-Turn RL',
    subtitle: 'Long-horizon credit assignment, memory graphs & tool grounding',
  },
  {
    title: 'Creative & Audio Workbenches',
    subtitle: 'Low-latency Rust/GPUI & SwiftUI apps, neural vocal & synth DSP',
  },
  {
    title: '3D Vision & Scene Generation',
    subtitle: 'Structured 3D latents, mesh reconstruction & layout diffusion',
  },
  {
    title: 'Retrieval, Ranking & AI Infra',
    subtitle: 'Generative recommenders, graph engines & agentic dev tooling',
  },
];

const HERO_PILLS = ['Agentic RL', 'Neural Audio', '3D Vision', 'Native Craft'];

const FALLBACK_STATS = {
  originalRepoCount: 28,
  blogPostCount: 36,
  topLanguages: [
    { name: 'Go', bytes: 11496894, share: 0.292, repoCount: 6 },
    { name: 'Swift', bytes: 10371947, share: 0.264, repoCount: 4 },
    { name: 'TypeScript', bytes: 7479597, share: 0.19, repoCount: 5 },
    { name: 'Rust', bytes: 5937358, share: 0.151, repoCount: 3 },
    { name: 'Python', bytes: 2010877, share: 0.051, repoCount: 4 },
    { name: 'Zig', bytes: 765655, share: 0.019, repoCount: 2 },
  ],
  remainderShare: 0.033,
};

function escapeXml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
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

async function fetchBlogPostCount() {
  try {
    const response = await fetchWithTimeout(RSS_URL, {
      headers: { 'User-Agent': 'zzqDeco-profile-generator' },
    });
    if (!response.ok) {
      throw new Error(`RSS HTTP ${response.status}`);
    }
    const xml = await response.text();
    const matches = xml.match(/<item\b[^>]*>/g);
    return matches && matches.length > 0 ? matches.length : FALLBACK_STATS.blogPostCount;
  } catch (error) {
    console.warn(`[generate_cards] RSS count fallback (${error.message})`);
    return FALLBACK_STATS.blogPostCount;
  }
}

async function loadTelemetryStats() {
  const token = resolveGitHubToken();
  const blogPostCount = await fetchBlogPostCount();

  if (token) {
    try {
      const repoStats = await fetchRepoStatsGraphQL(token);
      return { ...repoStats, blogPostCount };
    } catch (error) {
      console.warn(`[generate_cards] GraphQL fallback to REST (${error.message})`);
    }
  }

  try {
    const repoStats = await fetchRepoStatsREST(token);
    return { ...repoStats, blogPostCount };
  } catch (error) {
    console.warn(`[generate_cards] REST fallback to defaults (${error.message})`);
    return { ...FALLBACK_STATS, blogPostCount };
  }
}

function buildSharedStyle() {
  return `
    <style>
      .ui { font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'SF Pro Display', 'SF Pro Text', 'Segoe UI', 'PingFang SC', sans-serif; }
      .mono { font-family: 'JetBrains Mono', ui-monospace, 'SFMono-Regular', 'SF Mono', Menlo, Monaco, Consolas, monospace; }
    </style>`;
}

function renderHeroSvg(mode) {
  const t = THEMES[mode];
  let pillX = 36;
  const pillElements = HERO_PILLS.map((label) => {
    const width = Math.round(label.length * 7.0 + 22);
    const centerX = pillX + width / 2;
    const snippet = [
      `  <rect x="${pillX}" y="204" width="${width}" height="24" rx="4" fill="${t.bgInset}" stroke="${t.line}" stroke-width="1" />`,
      `  <text x="${centerX}" y="220" text-anchor="middle" class="mono" font-size="11" font-weight="500" fill="${t.fgSoft}">${escapeXml(label)}</text>`,
    ].join('\n');
    pillX += width + 10;
    return snippet;
  }).join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="248" viewBox="0 0 880 248" role="img" aria-label="zzqDeco — Tech and Life for Future">
  <title>zzqDeco — Tech &amp; Life for Future</title>${buildSharedStyle()}
  <rect x="0.5" y="0.5" width="879" height="247" rx="8" fill="${t.bgCanvas}" stroke="${t.line}" stroke-width="1" />

  <!-- Top kicker -->
  <line x1="36" y1="32" x2="60" y2="32" stroke="${t.terra}" stroke-width="1.5" />
  <text x="70" y="36" class="mono" font-size="11.5" font-weight="600" letter-spacing="1.4"><tspan fill="${t.terra}">$ WHOAMI</tspan><tspan dx="8" fill="${t.fgMuted}">·</tspan><tspan dx="8" fill="${t.fgMuted}">@ZZQDECO</tspan></text>
  <text x="844" y="36" text-anchor="end" class="mono" font-size="11" font-weight="500" letter-spacing="1.1" fill="${t.fgMuted}">SENGINE.AI  ·  SHENZHEN, CN</text>

  <!-- Editorial Headline -->
  <text x="36" y="88" class="ui" font-size="38" font-weight="700" letter-spacing="-1.1" fill="${t.fg}">Tech &amp; Life for&#160;<tspan fill="${t.terra}">Future.</tspan></text>

  <!-- Left-bordered editorial lede -->
  <line x1="36" y1="110" x2="36" y2="162" stroke="${t.lineStrong}" stroke-width="2" />
  <text x="52" y="128" class="ui" font-size="14.5" font-weight="600" fill="${t.fgSoft}">Full-Stack AI Engineer &amp; Researcher — Building only what I truly wanna build.</text>
  <text x="52" y="152" class="ui" font-size="13.5" font-weight="400" fill="${t.fgMuted}">Multi-turn Agentic RL, 3D vision &amp; scene generation, neural audio DSP, and native creative workbenches.</text>

  <!-- Hairline footer divider -->
  <line x1="36" y1="188" x2="844" y2="188" stroke="${t.line}" stroke-width="1" />

  <!-- Domain pills -->
${pillElements}

  <!-- Contact metadata -->
  <text x="844" y="220" text-anchor="end" class="mono" font-size="11.5" font-weight="500" fill="${t.fgMuted}"><tspan fill="${t.fgSoft}">zzqdeco.github.io</tspan><tspan dx="8" fill="${t.fgMuted}">·</tspan><tspan dx="8" fill="${t.fgMuted}">thermotics@icloud.com</tspan></text>
</svg>
`;
}

function renderTelemetrySvg(mode, stats) {
  const t = THEMES[mode];

  // Left column: 4 focus items
  const focusRows = FOCUS_ITEMS.map((item, idx) => {
    const titleY = 76 + idx * 55;
    const subY = titleY + 19;
    const dividerY = titleY + 35;
    const lines = [
      `  <text x="32" y="${titleY}" class="ui" font-size="13.5" font-weight="700" fill="${t.fg}">${escapeXml(item.title)}</text>`,
      `  <text x="32" y="${subY}" class="ui" font-size="11.5" font-weight="400" fill="${t.fgMuted}">${escapeXml(item.subtitle)}</text>`,
    ];
    if (idx < FOCUS_ITEMS.length - 1) {
      lines.push(
        `  <line x1="32" y1="${dividerY}" x2="412" y2="${dividerY}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
      );
    }
    return lines.join('\n');
  }).join('\n');

  // Right column: stacked bar segments
  const barX = 468;
  const barY = 54;
  const barWidth = 380;
  const barHeight = 8;
  const gap = 1.5;

  const segments = [
    ...stats.topLanguages.map((lang) => ({
      share: lang.share,
      color: t.langColors[lang.name] ?? t.langColors.Other,
    })),
    ...(stats.remainderShare > 0.004
      ? [{ share: stats.remainderShare, color: t.langColors.Other }]
      : []),
  ];

  const totalGap = gap * Math.max(0, segments.length - 1);
  const usableWidth = barWidth - totalGap;
  let segCursor = barX;
  const stackedRects = segments
    .map((seg, idx) => {
      const isLast = idx === segments.length - 1;
      const w = isLast
        ? Math.max(2, barX + barWidth - segCursor)
        : Math.max(2, Number((usableWidth * seg.share).toFixed(2)));
      const rect = `    <rect x="${segCursor.toFixed(2)}" y="${barY}" width="${w.toFixed(2)}" height="${barHeight}" fill="${seg.color}" />`;
      segCursor += w + gap;
      return rect;
    })
    .join('\n');

  // Right column: 6 language rows
  const maxShare = Math.max(...stats.topLanguages.map((lang) => lang.share), 0.01);
  const langRows = stats.topLanguages
    .map((lang, idx) => {
      const baseY = 92 + idx * 26;
      const color = t.langColors[lang.name] ?? t.langColors.Other;
      const pctText = `${(lang.share * 100).toFixed(1)}%`;
      const repoLabel = `${lang.repoCount} ${lang.repoCount === 1 ? 'repo' : 'repos'}`;
      const miniBarFill = Math.max(8, Math.round(108 * (lang.share / maxShare)));
      const lines = [
        `  <circle cx="474" cy="${baseY - 4}" r="4.5" fill="${color}" />`,
        `  <text x="488" y="${baseY}" class="mono" font-size="12" font-weight="700" fill="${t.fg}">${escapeXml(lang.name)}</text>`,
        `  <text x="586" y="${baseY}" class="mono" font-size="11" font-weight="400" fill="${t.fgMuted}">${escapeXml(repoLabel)}</text>`,
        `  <rect x="664" y="${baseY - 6}" width="108" height="4" rx="2" fill="${t.bgInset}" />`,
        `  <rect x="664" y="${baseY - 6}" width="${miniBarFill}" height="4" rx="2" fill="${color}" />`,
        `  <text x="848" y="${baseY}" text-anchor="end" class="mono" font-size="11.5" font-weight="500" fill="${t.fgSoft}">${escapeXml(pctText)}</text>`,
      ];
      if (idx < stats.topLanguages.length - 1) {
        const divY = baseY + 10;
        lines.push(
          `  <line x1="468" y1="${divY}" x2="848" y2="${divY}" stroke="${t.line}" stroke-width="1" stroke-dasharray="3 3" />`,
        );
      }
      return lines.join('\n');
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="880" height="300" viewBox="0 0 880 300" role="img" aria-label="zzqDeco Research Focus and Stack Telemetry">
  <title>zzqDeco — Research Focus &amp; Stack Telemetry</title>${buildSharedStyle()}
  <defs>
    <clipPath id="stack-bar-clip">
      <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="4" />
    </clipPath>
  </defs>

  <rect x="0.5" y="0.5" width="879" height="299" rx="8" fill="${t.bgCanvas}" stroke="${t.line}" stroke-width="1" />
  <line x1="440" y1="28" x2="440" y2="272" stroke="${t.line}" stroke-width="1" />

  <!-- Left column header -->
  <line x1="32" y1="34" x2="52" y2="34" stroke="${t.terra}" stroke-width="1.5" />
  <text x="62" y="38" class="mono" font-size="11" font-weight="600" letter-spacing="1.3"><tspan fill="${t.terra}">01 /</tspan><tspan dx="6" fill="${t.fgMuted}">RESEARCH &amp; FOCUS</tspan></text>

  <!-- Left column items -->
${focusRows}

  <!-- Right column header -->
  <line x1="468" y1="34" x2="488" y2="34" stroke="${t.terra}" stroke-width="1.5" />
  <text x="498" y="38" class="mono" font-size="11" font-weight="600" letter-spacing="1.3"><tspan fill="${t.terra}">02 /</tspan><tspan dx="6" fill="${t.fgMuted}">STACK TELEMETRY</tspan></text>
  <text x="848" y="38" text-anchor="end" class="mono" font-size="10.5" font-weight="500" letter-spacing="1.0" fill="${t.fgFaint}">NON-FORK BYTES</text>

  <!-- Stacked bar -->
  <rect x="${barX}" y="${barY}" width="${barWidth}" height="${barHeight}" rx="4" fill="${t.bgInset}" />
  <g clip-path="url(#stack-bar-clip)">
${stackedRects}
  </g>

  <!-- Language breakdown rows -->
${langRows}

  <!-- Summary footer -->
  <line x1="468" y1="244" x2="848" y2="244" stroke="${t.line}" stroke-width="1" />
  <text x="468" y="267" class="mono" font-size="11.5"><tspan font-weight="700" fill="${t.fg}">${escapeXml(stats.originalRepoCount)}</tspan><tspan dx="5" fill="${t.fgMuted}">original repos</tspan></text>
  <text x="658" y="267" text-anchor="middle" class="mono" font-size="11.5"><tspan font-weight="700" fill="${t.fg}">${escapeXml(stats.blogPostCount)}</tspan><tspan dx="5" fill="${t.fgMuted}">deep notes</tspan></text>
  <text x="848" y="267" text-anchor="end" class="mono" font-size="11.5"><tspan font-weight="700" fill="${t.terra}">${escapeXml(stats.topLanguages.length)}</tspan><tspan dx="5" fill="${t.fgMuted}">core stacks</tspan></text>
</svg>
`;
}

async function main() {
  const stats = await loadTelemetryStats();
  await mkdir(ASSETS_DIR, { recursive: true });

  await Promise.all([
    writeFile(path.join(ASSETS_DIR, 'hero-light.svg'), renderHeroSvg('light'), 'utf8'),
    writeFile(path.join(ASSETS_DIR, 'hero-dark.svg'), renderHeroSvg('dark'), 'utf8'),
    writeFile(
      path.join(ASSETS_DIR, 'telemetry-light.svg'),
      renderTelemetrySvg('light', stats),
      'utf8',
    ),
    writeFile(
      path.join(ASSETS_DIR, 'telemetry-dark.svg'),
      renderTelemetrySvg('dark', stats),
      'utf8',
    ),
  ]);

  console.log(
    `[generate_cards] Generated 4 SVGs (${stats.originalRepoCount} repos, ${stats.blogPostCount} notes, top: ${stats.topLanguages.map((l) => `${l.name} ${(l.share * 100).toFixed(1)}%`).join(', ')})`,
  );
}

main().catch((error) => {
  console.error('[generate_cards] Fatal error:', error);
  process.exit(1);
});

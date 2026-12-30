#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RSS_URL = 'https://zzqdeco.github.io/rss.xml';
const MAX_POSTS = 5;
const START_MARKER = '<!-- BLOG-POST-LIST:START -->';
const END_MARKER = '<!-- BLOG-POST-LIST:END -->';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const README_PATH = path.resolve(__dirname, '..', 'README.md');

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

function escapeMarkdownLinkText(text) {
  return text.replaceAll('[', '\\[').replaceAll(']', '\\]');
}

async function fetchLatestPosts() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);

  let xml;
  try {
    const response = await fetch(RSS_URL, {
      headers: { 'User-Agent': 'zzqDeco-profile-sync' },
      signal: controller.signal,
    });
    if (!response.ok) {
      throw new Error(`RSS HTTP ${response.status}`);
    }
    xml = await response.text();
  } finally {
    clearTimeout(timer);
  }

  const items = [...xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)]
    .map((match) => {
      const block = match[1];
      return {
        title: extractTag(block, 'title'),
        link: extractTag(block, 'link'),
        pubDate: formatUtcDate(extractTag(block, 'pubDate')),
      };
    })
    .filter((item) => item.title && item.link)
    .slice(0, MAX_POSTS);

  if (items.length === 0) {
    throw new Error('No <item> entries found in RSS feed');
  }

  return items;
}

async function main() {
  const posts = await fetchLatestPosts();
  const readme = await readFile(README_PATH, 'utf8');

  const startIdx = readme.indexOf(START_MARKER);
  const endIdx = readme.indexOf(END_MARKER);
  if (startIdx === -1 || endIdx === -1 || endIdx < startIdx) {
    throw new Error(`Markers ${START_MARKER} / ${END_MARKER} not found in README.md`);
  }

  const renderedList = posts
    .map(
      (post) =>
        `- \`${post.pubDate}\` · [**${escapeMarkdownLinkText(post.title)}**](${post.link})`,
    )
    .join('\n');

  const updated = [
    readme.slice(0, startIdx + START_MARKER.length),
    '\n',
    renderedList,
    '\n',
    readme.slice(endIdx),
  ].join('');

  if (updated !== readme) {
    await writeFile(README_PATH, updated, 'utf8');
    console.log(`[sync_rss] Updated README.md with ${posts.length} latest blog posts.`);
  } else {
    console.log('[sync_rss] README.md blog post list is already up to date.');
  }
}

main().catch((error) => {
  console.error('[sync_rss] Fatal error:', error);
  process.exit(1);
});

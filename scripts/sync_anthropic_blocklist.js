#!/usr/bin/env node
/**
 * 汇总 Anthropic / Claude 的 IP、CIDR、ASN、UA 清单，生成可直接使用的拦截配置：
 *   security/claude-block/ips.txt           合并去重后的全部 IP 段（IPv4 + IPv6）
 *   security/claude-block/cloudflare-waf.txt  Cloudflare WAF 自定义规则表达式（纯表达式，可直接粘贴）
 *   security/claude-block/nginx-deny.conf     Nginx deny 列表
 *
 * 数据来源：
 *   - Claude 官方爬虫 IP：https://claude.com/crawling/bots.json
 *   - Claude 托管浏览器（SAIL）：https://claude.com/.well-known/sail
 *   - 社区维护清单 anthropic-firewall：dist/ips.txt
 *   - ASN 与 UA 关键词来自 anthropic-firewall 的 cloudflare-waf.txt，并补充 Claude 桌面/CLI/MCP 等 UA
 *
 * 用法：node scripts/sync_anthropic_blocklist.js
 */
const fs = require('fs');
const path = require('path');

const SOURCES = {
  bots: 'https://claude.com/crawling/bots.json',
  sail: 'https://claude.com/.well-known/sail',
  ips: 'https://raw.githubusercontent.com/Learnmore-smart/anthropic-firewall/main/dist/ips.txt',
};

// Anthropic 相关 ASN（Cloudflare 的 ip.geoip.asnum 字段）
const ASNS = [4167, 60808, 399358, 400243, 401551];

// 需要拦截的 UA 关键词（小写子串匹配）
const UA_TOKENS = [
  'claudebot',
  'claude-searchbot',
  'claude-user',
  'claude-agent',
  'anthropic-ai',
  'claude-web',
  'anthropicbot',
  'claude-code',
  'claude-cli',
  'claude-desktop',
  'claude-mcp',
];

const OUT_DIR = path.join(__dirname, '..', 'security', 'claude-block');

async function fetchText(url, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) animenews-blocklist-sync' },
        signal: AbortSignal.timeout(25000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) {
      lastErr = e;
      if (i < retries - 1) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw lastErr;
}

const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?:\/(\d{1,2}))?$/;
const IPV6 = /^[0-9a-f:]+(?:\/\d{1,3})?$/i;

function normalize(raw) {
  const s = String(raw).trim();
  if (IPV4.test(s)) return s.includes('/') ? s : `${s}/32`;
  if (s.includes(':') && IPV6.test(s)) return s.includes('/') ? s : `${s}/128`;
  return null;
}

function ipv4ToInt(ip) {
  return ip.split('.').reduce((acc, p) => (acc << 8) + Number(p), 0) >>> 0;
}

function sortKey(cidr) {
  if (cidr.includes(':')) return { v: 6, start: 0, bits: 0, s: cidr };
  const [ip, bits = '32'] = cidr.split('/');
  return { v: 4, start: ipv4ToInt(ip), bits: Number(bits), s: cidr };
}

function parseBotsJson(text) {
  const data = JSON.parse(text);
  const out = [];
  for (const p of data.prefixes || []) {
    if (p.ipv4Prefix) out.push(p.ipv4Prefix);
    if (p.ipv6Prefix) out.push(p.ipv6Prefix);
  }
  return out;
}

function parseSail(text) {
  // SAIL 是 TOML 风格文本，抓取 ipv4_prefixes / ipv6_prefixes 数组里的字符串即可
  const out = [];
  for (const m of text.matchAll(/"(\d{1,3}(?:\.\d{1,3}){3}(?:\/\d{1,2})?|[0-9a-f:]+(?:\/\d{1,3})?)"/gi)) {
    out.push(m[1]);
  }
  return out;
}

function parseIpsTxt(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));
}

async function main() {
  const [botsText, sailText, ipsText] = await Promise.all([
    fetchText(SOURCES.bots),
    fetchText(SOURCES.sail),
    fetchText(SOURCES.ips),
  ]);

  const official = [...parseBotsJson(botsText), ...parseSail(sailText)];
  const community = parseIpsTxt(ipsText);
  const all = new Map();
  for (const raw of [...official, ...community]) {
    const n = normalize(raw);
    if (n) all.set(n, true);
  }

  const cidrs = [...all.keys()].sort((a, b) => {
    const ka = sortKey(a);
    const kb = sortKey(b);
    if (ka.v !== kb.v) return ka.v - kb.v;
    if (ka.start !== kb.start) return ka.start - kb.start;
    return ka.bits - kb.bits;
  });

  const generatedAt = new Date().toISOString();
  fs.mkdirSync(OUT_DIR, { recursive: true });

  // 1) ips.txt
  const ipsOut = [
    '# Anthropic / Claude 全部已收录 IP 段（IPv4 + IPv6，已去重排序）',
    `# Generated: ${generatedAt}`,
    '# Sources: claude.com/crawling/bots.json, claude.com/.well-known/sail, Learnmore-smart/anthropic-firewall',
    ...cidrs,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'ips.txt'), ipsOut);

  // 2) cloudflare-waf.txt（纯表达式，无注释，可直接粘贴到 Custom rules 表达式编辑器）
  const asnExpr = ASNS.map((n) => `ip.geoip.asnum eq ${n}`).join(' or ');
  const ipExpr = `ip.src in {${cidrs.join(', ')}}`;
  const uaExpr = UA_TOKENS.map((t) => `lower(http.user_agent) contains "${t}"`).join(' or ');
  const expr = `(${asnExpr}) or (${ipExpr}) or (${uaExpr})`;
  fs.writeFileSync(path.join(OUT_DIR, 'cloudflare-waf.txt'), expr + '\n');

  // 3) nginx-deny.conf
  const nginxOut = [
    '# Include inside http{} or server{} block.',
    `# Generated: ${generatedAt}`,
    ...cidrs.map((c) => `deny ${c};`),
    '',
  ].join('\n');
  fs.writeFileSync(path.join(OUT_DIR, 'nginx-deny.conf'), nginxOut);

  const v4 = cidrs.filter((c) => !c.includes(':')).length;
  const v6 = cidrs.length - v4;
  console.log(`合并 IP 段：${cidrs.length} 条（IPv4 ${v4} + IPv6 ${v6}）`);
  console.log(`Cloudflare 表达式长度：${expr.length} 字符`);
  console.log(`已写入：${OUT_DIR}`);
}

main().catch((e) => {
  console.error('同步失败:', e.message);
  process.exit(1);
});

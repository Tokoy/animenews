// Vercel Edge Middleware：对 Anthropic / Claude 相关 UA 返回 451。
// 部署位置：项目根目录 middleware.js，随 git push 由 Vercel 自动生效。
//
// 覆盖的 UA 关键词（不区分大小写）：
//   ClaudeBot, Claude-SearchBot, Claude-User, Claude-Agent,
//   anthropic-ai, Claude-Web, anthropicbot,
//   claude-code, claude-cli, claude-desktop, claude-mcp
//
// 注意：UA 可以被伪造，这一层只负责拦截“如实上报身份”的 Claude 流量；
// 按 IP / ASN 的硬拦截在 Cloudflare WAF 做（见 security/claude-block/）。

const ANTHROPIC_UA = /claudebot|claude-searchbot|claude-user|claude-agent|anthropic-ai|claude-web|anthropicbot|claude-code|claude-cli|claude-desktop|claude-mcp/i;

const BODY = [
  '451 Unavailable For Legal Reasons',
  '',
  'This site does not serve Anthropic crawlers, agents, or Claude-branded tools.',
  '本站内容未授权 Anthropic / Claude 抓取、索引或用于任何用途。',
  '',
  'Policy: https://news.ikeno.top/ai.txt',
  '',
].join('\n');

export default function middleware(request) {
  const ua = request.headers.get('user-agent') || '';
  if (ANTHROPIC_UA.test(ua)) {
    return new Response(BODY, {
      status: 451,
      headers: {
        'content-type': 'text/plain; charset=utf-8',
        'cache-control': 'no-store',
        'tdm-reservation': '1',
        'x-robots-tag': 'noai, noimageai',
        'x-blocked-by': 'claude-block',
      },
    });
  }
}

export const config = {
  matcher: '/:path*',
};

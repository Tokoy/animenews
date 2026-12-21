# Claude / Anthropic 全站屏蔽方案

站点链路：`访客 → Cloudflare（DNS 橙云代理）→ Vercel（静态托管）`

## 一、已经随仓库生效的（git push 后自动部署）

| 层 | 文件 | 作用 |
| --- | --- | --- |
| Vercel Edge Middleware | `middleware.js`（项目根目录） | 命中 Claude 系 UA 直接返回 `451`，不再下发页面内容 |
| 响应头 | `vercel.json` | 全站附带 `TDM-Reservation: 1`、`X-Robots-Tag: noai, noimageai` |
| robots.txt | `public/robots.txt` | 对 11 个 Claude / Anthropic UA 声明 `Disallow: /`（仅对守规矩的爬虫有效） |
| AI 政策 | `public/ai.txt` | 人类与机器可读的使用政策，明确未授权 Anthropic 使用 |
| TDM 保留 | `public/.well-known/tdmrep.json` | W3C TDM Reservation Protocol，保留文本与数据挖掘权利 |

拦截的 UA 关键词（不区分大小写）：
`ClaudeBot`、`Claude-SearchBot`、`Claude-User`、`Claude-Agent`、`anthropic-ai`、`Claude-Web`、`anthropicbot`、`claude-code`、`claude-cli`、`claude-desktop`、`claude-mcp`

## 二、需要手动配置一次的：Cloudflare WAF（按 IP / ASN 的硬拦截）

为什么必须在 Cloudflare 做：域名走了橙云代理，Vercel 看到的来源 IP 是 Cloudflare 回源 IP，真实客户端 IP 与 ASN 只在 Cloudflare 边缘可见。UA 可伪造，ASN + IP 段才是“网段级”拦截。

步骤（Cloudflare 控制台，免费版即可）：

1. 进入 `ikeno.top` 区域 → **Security → WAF → Custom rules → Create rule**
2. 名称填 `Block Claude / Anthropic`，表达式编辑器切换到「Edit expression」，把 [`cloudflare-waf.txt`](./cloudflare-waf.txt) 全文粘贴进去（纯表达式，无注释，约 2.3 KB）
3. 操作选 **Block**，保存并启用
4. 可选加一层：**Bots → AI Scrapers and Crawlers → Block**（一键阻止 AI 抓取爬虫，对 `ClaudeBot` 等有效，但覆盖不到 `Claude-User` 这类用户触发的代理，所以自定义规则仍需保留）

规则内容 = 以下三部分的「或」：

- **ASN**：`4167`、`60808`、`399358`、`400243`、`401551`
- **IP 段**：Claude 官方爬虫声明（`claude.com/crawling/bots.json`）+ 托管浏览器 SAIL（`claude.com/.well-known/sail`）+ 社区清单 `anthropic-firewall`，合并去重后 80+ 条（含 IPv6）
- **UA 关键词**：上表 11 个

> 若免费版提示表达式超长：拆成两条规则（一条只留 ASN + IP，一条只留 UA），或把 IP 段导入 **Account → Lists → IP Lists** 后在表达式里写 `ip.src in $anthropic_ips`。

## 三、IP 段会变，定期刷新

```bash
node scripts/sync_anthropic_blocklist.js
```

会重新拉取上述三个上游，覆盖生成：

- `ips.txt`：全部 IP 段纯文本
- `cloudflare-waf.txt`：Cloudflare WAF 表达式
- `nginx-deny.conf`：Nginx `deny` 列表（以后换自建反代时用）

刷新后重新粘贴一次 Cloudflare 规则即可。

## 四、效果边界（实话实说）

- **能挡住的**：Anthropic 官方爬虫（ClaudeBot / Claude-SearchBot）、用户触发的 Claude 网页访问与代理（Claude-User / Claude-Agent）、Claude 托管浏览器（SAIL IP 段）、Claude Code / CLI / Desktop / MCP 等带标识的客户端。
- **挡不住的**：伪造普通浏览器 UA 的抓取（只能靠 ASN / IP 层）、通过 API 或第三方渠道已经获取的内容、以及 Claude 在对话中引用历史缓存的情况。
- **副作用**：`Claude-User` / `Claude-Agent` 被挡后，用户在 Claude 里让它打开本站链接会失败——这正是“全屏蔽”的预期效果；普通搜索引擎（Google / Bing / 百度）不受影响。
- **robots.txt / ai.txt / tdmrep.json** 只是声明，不构成技术拦截，也不约束 GitHub 上的仓库副本；仓库层面的“禁止 Claude 使用”（如 MITNC-1.0 许可证、`CLAUDE.md` 声明、`npx no-anthropic`）是另一件事，需要的话可以再做。

# 使用说明

## 技术栈

- **Astro 7**（静态输出）+ `@astrojs/sitemap` + `@astrojs/rss`
- **Tailwind CSS v4** + **DaisyUI v5**（自定义 `newslight` / `newsdark` 双主题，支持手动切换并记忆）
- Markdown 内容集合：`src/content.config.ts` + `src/content/posts/`
- 运行时按需加载：Twikoo 评论、sakana-widget 小鱼挂件

## 环境要求

- Node.js **>= 22.23.4**（Astro 7 要求）
- 首次使用执行 `npm install`

## 环境变量（.env）

```env
# 动漫新闻 RSS（animeanime.jp）
RSS_URL_JP=https://animeanime.jp/rss20/index.rdf

# 游戏新闻 RSS（4Gamer.net）
RSS_URL_GAME_JP=https://www.4gamer.net/rss/index.xml

# GitHub（可选，旧接口使用）
GITHUB_ACCESS_TOKEN=your_github_token_here

NODE_ENV=production
```

## 常用命令

```bash
npm run dev        # 本地开发
npm run build      # 构建静态站点到 dist/
npm run preview    # 预览构建产物
npm run scrape     # 抓取最新动漫 + 游戏新闻（不推送）
npm run crawl      # 抓取 + 提交并推送到 GitHub
```

## 内容流程

1. `scripts/scrape_raw_content.js` 抓取 animeanime.jp 最新 3 篇
2. `scripts/scrape_game_content.js` 抓取 4Gamer.net 最新 3 篇
3. 新文章以 Markdown 保存到 `src/content/posts/`，并生成 `.needs_translation` 标记
4. 由大模型翻译正文、frontmatter 并移除标记文件
5. 提交并推送到 GitHub，部署平台自动构建发布

## 目录说明

- `src/content/posts/` — 全部文章（Markdown + frontmatter）
- `src/pages/posts/[slug].astro` — 文章详情页
- `src/pages/index.astro` — 首页（精选 + 最新 + 更多）
- `src/pages/archive.astro` — 归档（按动漫/游戏分类 + 标签）
- `src/pages/tags/[tag].astro` — 标签页
- `src/pages/rss.xml.js` — RSS 输出
- `src/styles/global.css` — 设计系统、主题与正文排版
- `src/plugins/rehype-post-images.mjs` — Markdown 图片转 figure 的 rehype 插件
- `scripts/` — 抓取与推送脚本
- `cron/` — 定时任务入口（当前无系统 crontab，需要时手动运行或自行配置）

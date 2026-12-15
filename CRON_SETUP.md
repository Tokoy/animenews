# Cron 任务配置说明

## 任务概述

目前只保留一个定时任务：

1. **抓取任务** - 定期抓取最新的动漫新闻（animeanime.jp）与游戏新闻（4Gamer.net）并推送到 GitHub

> 自动翻译任务已移除（原 NVIDIA 模型已下线，翻译改由大模型直接处理）。

## 脚本位置

- `/Users/ike/Documents/animenews/cron/scrape_job.js` - 抓取任务脚本（抓取结果写入 `src/content/posts/`）

## 环境要求

- Node.js >= 22.23.4（Astro 7 要求），脚本使用 `/opt/homebrew/opt/node@24/bin/node` 运行。

## 配置方法

### 方法1：系统crontab

编辑系统crontab：
```bash
crontab -e
```

添加以下行（根据需要调整时间间隔）：
```bash
# 每30分钟执行一次抓取任务
*/30 * * * * cd /Users/ike/Documents/animenews && node cron/scrape_job.js >> /var/log/anime_scrape.log 2>&1
```

如果之前配置过 `translate_job.js` 的定时条目，请一并删除。

### 方法2：使用node-cron包

```javascript
const cron = require('node-cron');
const { scrapeLatestArticles } = require('./scripts/scrape_raw_content');

// 每30分钟抓取一次
cron.schedule('*/30 * * * *', async () => {
  console.log('执行抓取任务...');
  await scrapeLatestArticles(3);
});
```

## 手动运行

```bash
# 运行完整流程（抓取+推送）
npm run crawl

# 仅抓取
npm run scrape
```

## 文件标记系统

- 新抓取的文章会自动创建 `.needs_translation` 标记文件
- 翻译完成后再手动删除标记文件
- 目前标记仅用于提示“该文章尚未翻译”

## 注意事项

1. 确保 `.env` 文件中有正确的 RSS 地址配置
2. 推送需要能访问 GitHub（本机 SSH 22 不通，需走 `ssh.github.com:443`）

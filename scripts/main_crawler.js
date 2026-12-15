#!/usr/bin/env node

const { scrapeLatestArticles } = require('./scrape_raw_content');
const { scrapeLatestArticles: scrapeGameArticles } = require('./scrape_game_content');
const { exec } = require('child_process');
const fs = require('fs');

/**
 * 推送更改到GitHub
 * 先尝试 origin；若 SSH 22 不通则回退到 ssh.github.com:443
 */
function pushToGitHub() {
  return new Promise((resolve, reject) => {
    console.log('正在推送更改到GitHub...');
    // 只暂存文章目录，避免把本地其他改动一并提交；没有新文章时跳过 commit
    const cmd = 'git add src/content/posts && (git diff --cached --quiet || git commit -m "feat: 更新动漫与游戏新闻文章") && (git push origin main || git push ssh://git@ssh.github.com:443/Tokoy/animenews.git main || GIT_SSH_COMMAND="ssh -o HostName=140.82.112.35 -o HostKeyAlias=ssh.github.com -o StrictHostKeyChecking=accept-new -o ConnectTimeout=15" git push ssh://git@ssh.github.com:443/Tokoy/animenews.git main)';
    exec(cmd, { timeout: 180000, env: { ...process.env, GIT_SSH_COMMAND: process.env.GIT_SSH_COMMAND || 'ssh -o ConnectTimeout=15' } },
      (error, stdout, stderr) => {
        if (error) {
          console.error('Git操作失败:', error.message);
          reject(error);
          return;
        }
        console.log('成功推送到GitHub');
        resolve(stdout);
      }
    );
  });
}

/**
 * 运行完整流程：抓取（动漫 + 游戏） -> 推送
 * （翻译由大模型后续处理，不再包含自动翻译步骤）
 */
async function runFullPipeline() {
  console.log('🚀 开始运行动漫/游戏新闻爬虫完整流程...\n');
  
  // 1. 抓取最新文章
  console.log('1. 开始抓取最新动漫新闻...');
  const animeCount = await scrapeLatestArticles(3);
  console.log(`动漫新闻抓取完成: ${animeCount} 篇`);

  console.log('2. 开始抓取最新游戏新闻...');
  const gameCount = await scrapeGameArticles(3);
  console.log(`游戏新闻抓取完成: ${gameCount} 篇`);

  const scrapedCount = animeCount + gameCount;
  
  if (scrapedCount > 0) {
    console.log(`\n3. 推送更新到GitHub...`);
    
    // 3. 推送更改到GitHub
    try {
      await pushToGitHub();
      console.log('\n✅ 完整流程执行成功！');
      console.log(`📊 统计: 抓取 ${scrapedCount}（动漫 ${animeCount} + 游戏 ${gameCount}）, 已推送`);
    } catch (error) {
      console.error('\n❌ 推送失败，但文章已处理完成');
      console.error('错误详情:', error.message);
    }
  } else {
    console.log('⚠️ 没有新文章需要处理');
  }
}

/**
 * 只抓取不推送
 */
async function runScrapeOnly() {
  console.log('🔄 开始只抓取文章...');
  const animeCount = await scrapeLatestArticles(3);
  const gameCount = await scrapeGameArticles(3);
  console.log(`📊 抓取完成: ${animeCount + gameCount} 篇文章（动漫 ${animeCount} + 游戏 ${gameCount}）`);
}

if (require.main === module) {
  // 解析命令行参数
  const args = process.argv.slice(2);
  const mode = args[0] || 'full'; // 默认执行完整流程

  // 运行相应的模式
  switch(mode) {
    case 'full':
      runFullPipeline().catch(console.error);
      break;
    case 'scrape-only':
      runScrapeOnly().catch(console.error);
      break;
    default:
      console.log('用法:');
      console.log('  node main_crawler.js                    # 完整流程（抓取+推送）');
      console.log('  node main_crawler.js scrape-only       # 仅抓取');
      break;
  }
}

module.exports = { pushToGitHub, runFullPipeline, runScrapeOnly };
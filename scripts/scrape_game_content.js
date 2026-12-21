/**
 * 4gamer.net 游戏新闻抓取脚本
 * 抓取最新游戏新闻，生成原始 markdown（日文）+ .needs_translation 标记
 * 用法: node scripts/scrape_game_content.js [limit]
 */
const axios = require('axios');
const cheerio = require('cheerio');
const fs = require('fs');
const moment = require('moment');
const { XMLParser } = require('fast-xml-parser');
require('dotenv').config();

const SITE_DOMAIN = 'https://www.4gamer.net';
const POSTS_DIR = 'src/content/posts/';
let existingLinks = null;

/**
 * 带超时与重试的请求
 */
const BROWSER_UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

async function fetchWithRetry(url, options = {}, retries = 2) {
  let lastError;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      return await axios.get(url, {
        timeout: 30000,
        ...options,
        headers: { 'User-Agent': BROWSER_UA, 'Accept-Language': 'ja,en;q=0.8', ...(options.headers || {}) },
      });
    } catch (error) {
      lastError = error;
      if (attempt < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
    }
  }
  throw lastError;
}

/**
 * 一次性扫描所有已有文章，建立原文链接索引
 */
function buildExistingLinksIndex() {
  existingLinks = new Set();
  if (!fs.existsSync(POSTS_DIR)) return existingLinks;
  for (const file of fs.readdirSync(POSTS_DIR)) {
    if (!file.endsWith('.md')) continue;
    try {
      const content = fs.readFileSync(POSTS_DIR + file, 'utf8');
      const match = content.match(/\[原文地址\]\(([^)]+)\)/);
      if (match) existingLinks.add(match[1].trim());
    } catch (e) { /* skip */ }
  }
  return existingLinks;
}

/**
 * 获取 RSS 文章列表（4gamer 使用 RDF 1.0 格式）
 */
async function getRssArticles() {
  const rssUrl = process.env.RSS_URL_GAME_JP;
  try {
    const response = await fetchWithRetry(rssUrl, { headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' } });
    const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });
    const jsonData = parser.parse(response.data);
    const items = jsonData['rdf:RDF'].item;
    return Array.isArray(items) ? items : [items];
  } catch (error) {
    console.error('获取RSS失败:', error.message);
    return [];
  }
}

/**
 * 抓取单篇文章正文
 */
async function scrapeArticleContent(item) {
  try {
    const response = await fetchWithRetry(item.link, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36' }
    });
    const $ = cheerio.load(response.data);

    // 正文容器
    const articleBody = $('.maintxt .entry-content').first();
    if (articleBody.length === 0) return null;

    // 移除噪声元素
    articleBody.find('script, style, noscript').remove();
    articleBody.find('.release_table, .release_caution, .QRCODE_POPUP, .QRCODE_IMAGE, .emphasis, .finding, .sns_area, .related').remove();

    // 截图链接壳：先取出其中的图片，再删除空链接
    articleBody.find('a[href^="./screenshot"]').find('img').unwrap();
    articleBody.find('a[href^="./screenshot"]').remove();

    // 图片表格（img_center）直接替换为其中的 img
    articleBody.find('table.img_center').each((i, el) => {
      const imgs = $(el).find('img');
      if (imgs.length > 0) {
        $(el).replaceWith(imgs);
      } else {
        $(el).remove();
      }
    });

    // 图片处理：相对路径补全域名，TN缩略图换SS大图，过滤小图标
    articleBody.find('img').each((i, el) => {
      let src = $(el).attr('src') || '';
      if (src.startsWith('//')) src = 'https:' + src;
      else if (src.startsWith('/')) src = SITE_DOMAIN + src;
      // 过滤装饰性小图
      if (/qrcode|\/tags\/|\/image\/|icon_|\.gif/i.test(src)) {
        $(el).remove();
        return;
      }
      // 缩略图换大图
      src = src.replace(/\/TN\//, '/SS/');
      $(el).attr('src', src);
      // 从 data-img-info 提取原始宽高（减少 CLS 布局偏移），如 "512x288,2"
      const imgInfo = ($(el).attr('data-img-info') || '').split(',')[0];
      const dims = imgInfo.split('x').map(Number);
      if (dims.length === 2 && dims[0] > 0 && dims[1] > 0) {
        $(el).attr('width', dims[0]);
        $(el).attr('height', dims[1]);
      }
      $(el).removeAttr('onclick').removeAttr('loading').removeAttr('class').removeAttr('data-img-info');
    });

    // 去掉空链接壳（保留内部内容）
    articleBody.find('a').each((i, el) => {
      const $a = $(el);
      if (!$a.attr('href') || $a.attr('href').startsWith('./')) {
        $a.replaceWith($a.html());
      }
    });

    return {
      title: item.title || $('meta[property="og:title"]').attr('content') || '',
      link: item.link || item['@_rdf:about'],
      pubDate: item['dc:date'] || new Date().toISOString(),
      description: item.description ? item.description.replace(/<[^>]+>/g, '').trim().slice(0, 300) : '',
      content: articleBody.html().trim(),
      cover: $('meta[property="og:image"]').attr('content') || ''
    };
  } catch (error) {
    console.error(`抓取文章失败 ${item.link}:`, error.message);
    return null;
  }
}

/**
 * 生成原始 markdown
 */
function createRawMarkdown(article) {
  const pubDate = new Date(article.pubDate).toISOString();
  const timestamp = moment().format('YYYYMMDD_HHmmss');
  const slug = `${timestamp}_${Math.random().toString(36).substring(2, 10)}`;

  // 转义 frontmatter 中的单引号
  const esc = (s) => String(s || '').replace(/'/g, "\\'");

  const markdown = `---
title: '${esc(article.title)}'
pubDate: ${pubDate}
description: '${esc(article.description)}'
author: '4Gamer.net'
cover:
  url: '${article.cover}'
  square: '${article.cover}'
  alt: "cover"
tags: ['gamenews','game','游戏资讯']
theme: 'light'
featured: false
---
![cover](${article.cover})

  ${article.content}

> [原文地址](${article.link})
`;
  return markdown;
}

/**
 * 保存文件
 */
function saveArticleToFile(articleData) {
  const filename = `game_${moment().format('YYYYMMDD_HHmmss')}_${Math.random().toString(36).substring(2, 10)}.md`;
  const filePath = `${POSTS_DIR}${filename}`;
  fs.writeFileSync(filePath, articleData);
  fs.writeFileSync(filePath + '.needs_translation', '');
  console.log(`已保存: ${filePath}`);
}

/**
 * 按原文链接去重
 */
function isArticleAlreadyScraped(link) {
  if (!existingLinks) buildExistingLinksIndex();
  return existingLinks.has(link);
}

/**
 * 主函数
 */
async function scrapeLatestArticles(limit = 3) {
  console.log('开始获取4gamer RSS文章...');
  const articles = await getRssArticles();

  if (!articles || articles.length === 0) {
    console.log('没有获取到文章');
    return 0;
  }

  console.log(`获取到 ${articles.length} 篇文章，正在处理最新 ${limit} 篇...`);

  buildExistingLinksIndex();

  let processedCount = 0;
  for (let i = 0; i < Math.min(limit, articles.length); i++) {
    console.log(`处理第 ${i + 1}/${Math.min(limit, articles.length)} 篇...`);

    if (isArticleAlreadyScraped(articles[i].link)) {
      console.log(`跳过（已存在）: ${(articles[i].title || '').slice(0, 40)}`);
      continue;
    }

    const articleData = await scrapeArticleContent(articles[i]);
    if (articleData && articleData.content) {
      const markdownData = createRawMarkdown(articleData);
      saveArticleToFile(markdownData);
      existingLinks.add(articleData.link);
      processedCount++;
      await new Promise(resolve => setTimeout(resolve, 1500));
    } else {
      console.log(`跳过文章: ${(articles[i].title || '').slice(0, 40)}`);
    }
  }

  console.log(`完成！共处理 ${processedCount} 篇文章`);
  return processedCount;
}

module.exports = { scrapeLatestArticles, getRssArticles };

// 直接运行时执行
if (require.main === module) {
  const limit = parseInt(process.argv[2] || '3', 10);
  scrapeLatestArticles(limit).then(count => {
    process.exit(count > 0 ? 0 : 0);
  }).catch(err => {
    console.error('执行失败:', err);
    process.exit(1);
  });
}

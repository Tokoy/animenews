/**
 * IndexNow 自动提交脚本
 * 发布新文章后调用，向 Bing/Naver/Seznam 等搜索引擎实时推送 URL，实现发布即收录
 * 用法:
 *   node scripts/indexnow_submit.js          # 提交站点全部文章 URL
 *   node scripts/indexnow_submit.js <url>    # 只提交指定 URL（可多个）
 */
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const SITE = 'https://news.ikeno.top';
const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';

// 读取站点根目录的 key 文件（格式: <key>.txt）
function getIndexNowKey() {
  const publicDir = path.join(__dirname, '..', 'public');
  const files = fs.readdirSync(publicDir).filter(f => /^[0-9a-f]{32}\.txt$/.test(f));
  if (files.length === 0) {
    console.error('错误: 未找到 IndexNow key 文件（public/<key>.txt）');
    process.exit(1);
  }
  return files[0].replace('.txt', '');
}

// 收集全部文章 URL
function getAllPostUrls() {
  const postsDir = path.join(__dirname, '..', 'src', 'pages', 'posts');
  if (!fs.existsSync(postsDir)) return [];
  return fs.readdirSync(postsDir)
    .filter(f => f.endsWith('.md'))
    .map(f => `${SITE}/posts/${f.replace('.md', '')}/`);
}

async function submit(urls) {
  const key = getIndexNowKey();
  const keyLocation = `${SITE}/${key}.txt`;

  console.log(`IndexNow key: ${key}`);
  console.log(`key 文件位置: ${keyLocation}`);
  console.log(`提交 ${urls.length} 个 URL...`);

  try {
    const response = await axios.post(INDEXNOW_ENDPOINT, {
      host: 'news.ikeno.top',
      key: key,
      keyLocation: keyLocation,
      urlList: urls
    }, {
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      timeout: 15000
    });
    console.log(`✅ 提交成功 (HTTP ${response.status})`);
    urls.forEach(u => console.log(`   - ${u}`));
    return true;
  } catch (error) {
    const status = error.response?.status;
    if (status === 200) {
      console.log(`✅ 提交成功 (HTTP 200)`);
      urls.forEach(u => console.log(`   - ${u}`));
      return true;
    }
    // 202 = 已接受，403 = key 无效，422 = URL 无效，429 = 限流
    console.error(`❌ 提交失败 (HTTP ${status}): ${error.response?.data || error.message}`);
    return false;
  }
}

if (require.main === module) {
  const args = process.argv.slice(2);
  const urls = args.length > 0 ? args : getAllPostUrls();
  if (urls.length === 0) {
    console.log('没有可提交的 URL');
    process.exit(0);
  }
  submit(urls).then(ok => process.exit(ok ? 0 : 1));
}

module.exports = { submit, getAllPostUrls };

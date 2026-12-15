import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { unified } from '@astrojs/markdown-remark';
import { rehypePostImages } from './src/plugins/rehype-post-images.mjs';

// 与 src/consts.js 中的 SITE_URL 保持一致（配置文件不直接引入 ESM 常量，避免 Node 模块类型告警）
const SITE_URL = 'https://news.ikeno.top';

// https://astro.build/config
export default defineConfig({
  site: SITE_URL,
  markdown: {
    // Astro 7 默认处理器为 Sätteri；这里显式保留 unified 以使用现有 rehype 插件
    processor: unified({
      rehypePlugins: [rehypePostImages],
    }),
    syntaxHighlight: false,
  },
  vite: {
    plugins: [tailwindcss()],
    build: {
      // twikoo 评论 SDK 体积较大但为按需加载，放宽告警阈值
      chunkSizeWarningLimit: 700,
    },
  },
  integrations: [sitemap()],
});

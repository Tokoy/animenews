import { visit } from 'unist-util-visit';

function textOf(node) {
  if (!node) return '';
  if (node.type === 'text') return node.value || '';
  return (node.children || []).map(textOf).join('');
}

function splitAlt(alt) {
  const raw = alt || '';
  const [label] = raw.split('|');
  return label.trim();
}

/**
 * Markdown 图片 -> <figure class="post-figure">
 * - 首个 figure 标记为 post-cover，首屏图片使用 eager 加载
 * - 其余图片懒加载
 * - 仅当图片带有 title 时生成 figcaption
 */
export function rehypePostImages() {
  return (tree) => {
    let figureIndex = 0;

    visit(tree, 'element', (node) => {
      if (node.tagName !== 'p') return;
      const meaningful = (node.children || []).filter(
        (child) => !(child.type === 'text' && !child.value.trim())
      );
      if (meaningful.length !== 1 || meaningful[0].tagName !== 'img') return;

      const img = meaningful[0];
      const props = img.properties || {};
      const isCover = figureIndex === 0;
      figureIndex++;

      const alt = splitAlt(props.alt);
      const title = props.title ? String(props.title) : '';
      const imageProps = {
        src: props.src,
        alt: alt || '',
        loading: isCover ? 'eager' : 'lazy',
        decoding: 'async',
      };
      if (isCover) imageProps.fetchpriority = 'high';
      if (props.width) imageProps.width = props.width;
      if (props.height) imageProps.height = props.height;

      const children = [
        {
          type: 'element',
          tagName: 'img',
          properties: imageProps,
          children: [],
        },
      ];

      if (title) {
        children.push({
          type: 'element',
          tagName: 'figcaption',
          properties: {},
          children: [{ type: 'text', value: title }],
        });
      }

      node.tagName = 'figure';
      node.properties = {
        className: ['post-figure', isCover ? 'post-cover' : 'post-inline-figure'].filter(Boolean),
      };
      node.children = children;
    });

    // 外链补充安全属性
    visit(tree, 'element', (node) => {
      if (node.tagName !== 'a') return;
      const href = node.properties?.href;
      if (typeof href === 'string' && /^https?:\/\//.test(href)) {
        node.properties.target = '_blank';
        node.properties.rel = ['noopener', 'noreferrer'];
      }
    });
  };
}

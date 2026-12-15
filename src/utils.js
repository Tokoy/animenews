export function formatDate(dateString) {
  const date = new Date(dateString);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return year + " 年 " + month + " 月 " + day + " 日";
}

export function formatDateV2(dateString) {
  const d = new Date(dateString);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function readingTime(text = "") {
  // 去掉 HTML 标签、图片与链接地址后再估算，避免长 alt / URL 拉高阅读时长
  const plain = String(text)
    .replace(/<[^>]*>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, " ");
  const cjk = (plain.match(/[\u3040-\u30ff\u3400-\u9fff]/g) || []).length;
  const words = (plain.match(/[A-Za-z0-9]+/g) || []).length;
  return Math.max(1, Math.round(cjk / 420 + words / 300));
}

export function getCategory(tags = []) {
  const list = Array.isArray(tags) ? tags : [];
  if (list.includes("游戏资讯") || list.includes("gamenews") || list.includes("game")) {
    return { key: "game", label: "游戏", tag: "游戏资讯" };
  }
  return { key: "anime", label: "动漫", tag: "动漫资讯" };
}

export function postUrl(post) {
  return `/posts/${post.id}/`;
}

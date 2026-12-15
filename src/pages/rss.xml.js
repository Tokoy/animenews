import rss, { pagesGlobToRssItems } from '@astrojs/rss';
import { SITE_TITLE, SITE_DESCRIPTION, SITE_URL, SITE_LANG } from '../consts';

export async function get() {
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site: SITE_URL,
    items: await pagesGlobToRssItems(import.meta.glob('./posts/*.md')),
    customData: `<language>${SITE_LANG.toLowerCase()}</language>`,
  });
}

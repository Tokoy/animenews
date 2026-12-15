import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ base: './src/content/posts', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    pubDate: z.coerce.date(),
    description: z.string().default(''),
    author: z.string().default('Anime News'),
    cover: z.object({
      url: z.string(),
      square: z.string().optional(),
      alt: z.string().optional(),
    }),
    tags: z.array(z.string()).default([]),
    theme: z.string().optional(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { posts };

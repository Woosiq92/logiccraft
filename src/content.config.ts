import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// 시험별 칼럼. 파일 위치: src/content/guides/<exam>/<slug>.md → /<exam>/guide/<slug>/
const guides = defineCollection({
  loader: glob({ pattern: '*/*.md', base: './src/content/guides' }),
  schema: z.object({
    title: z.string().max(60),
    description: z.string().min(50).max(170),
    category: z.string(),
    order: z.number().int(),
    related: z.array(z.string()).min(2).max(4),
    updated: z.coerce.date(),
    sources: z.array(z.object({ name: z.string(), url: z.string().url() })).default([]),
  }),
});

export const collections = { guides };

import type { MetadataRoute } from 'next';
import { site } from '@/content/site';
import { getPosts } from '@/lib/blog';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPosts();
  return [
    { url: site.url, priority: 1 },
    { url: `${site.url}/work`, priority: 0.8 },
    { url: `${site.url}/resume`, priority: 0.8 },
    { url: `${site.url}/blog`, priority: 0.5 },
    ...posts.map((p) => ({
      url: `${site.url}/blog/${p.slug}`,
      lastModified: p.date,
      priority: 0.4,
    })),
  ];
}

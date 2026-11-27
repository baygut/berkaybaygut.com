import { promises as fs } from 'node:fs';
import path from 'node:path';

export type PostMeta = {
  slug: string;
  title: string;
  date: string;
  excerpt: string;
  tags: string[];
  draft: boolean;
};

export type Post = PostMeta & { content: string };

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

// Minimal frontmatter reader: `key: value` lines, where value is JSON or a bare string.
function parse(slug: string, raw: string): Post {
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(raw);
  if (!match) throw new Error(`content/blog/${slug}.md is missing frontmatter`);
  const data: Record<string, unknown> = {};
  for (const line of match[1].split('\n')) {
    const i = line.indexOf(':');
    if (i === -1) continue;
    const key = line.slice(0, i).trim();
    const value = line.slice(i + 1).trim();
    try {
      data[key] = JSON.parse(value);
    } catch {
      data[key] = value;
    }
  }
  return {
    slug,
    title: String(data.title ?? slug),
    date: String(data.date ?? ''),
    excerpt: String(data.excerpt ?? ''),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    draft: data.draft === true,
    content: match[2].trim(),
  };
}

async function readAll(): Promise<Post[]> {
  const files = (await fs.readdir(BLOG_DIR)).filter((f) => f.endsWith('.md'));
  const posts = await Promise.all(
    files.map(async (file) =>
      parse(file.replace(/\.md$/, ''), await fs.readFile(path.join(BLOG_DIR, file), 'utf8'))
    )
  );
  return posts.filter((p) => !p.draft).sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPosts(): Promise<PostMeta[]> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  return (await readAll()).map(({ content, ...meta }) => meta);
}

export async function getPost(slug: string): Promise<Post | undefined> {
  return (await readAll()).find((p) => p.slug === slug);
}

export function formatDate(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

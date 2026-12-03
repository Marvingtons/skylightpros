import type { MetadataRoute } from 'next';
import { realProjects } from '@/content/projects';
import { siteUrl } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const pages: { path: string; priority: number; freq: 'monthly' | 'yearly' }[] = [
    { path: '', priority: 1, freq: 'monthly' },
    { path: '/services', priority: 0.9, freq: 'monthly' },
    { path: '/projects', priority: 0.8, freq: 'monthly' },
    { path: '/about', priority: 0.6, freq: 'yearly' },
    { path: '/contact', priority: 0.9, freq: 'yearly' },
  ];
  return [
    ...pages.map((p) => ({ url: siteUrl + p.path, lastModified: now, changeFrequency: p.freq, priority: p.priority })),
    ...realProjects.map((p) => ({ url: `${siteUrl}/projects/${p.slug}`, lastModified: now, changeFrequency: 'yearly' as const, priority: 0.5 })),
  ];
}

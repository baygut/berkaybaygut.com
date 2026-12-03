import type { Metadata, Viewport } from 'next';
import { Inter, Space_Grotesk } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { site } from '@/content/site';
import './globals.css';

const inter = Inter({ subsets: ['latin', 'latin-ext'], variable: '--font-inter', display: 'swap' });
const display = Space_Grotesk({
  subsets: ['latin', 'latin-ext'],
  weight: ['500', '700'],
  variable: '--font-display',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name}, frontend engineer`, template: `%s | ${site.name}` },
  description: site.description,
  icons: { icon: '/favicon.png', apple: '/favicon.png' },
  openGraph: {
    title: `${site.name}, frontend engineer`,
    description: site.description,
    url: site.url,
    siteName: site.name,
    images: ['/statue-poster.webp'],
    type: 'website',
  },
  twitter: { card: 'summary_large_image' },
  // AdSense site verification: the account's ads run on takas.berkaybaygut.com, which AdSense
  // approves through this root domain. No ads are shown on this site.
  other: { 'google-adsense-account': 'ca-pub-1017605369698581' },
};

export const viewport: Viewport = { themeColor: '#F5F3EE' };

// Structured data: tells search engines this site, LinkedIn and GitHub are one person.
const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Person',
      '@id': `${site.url}/#person`,
      name: site.name,
      url: site.url,
      jobTitle: 'Software Engineer',
      worksFor: { '@type': 'Organization', name: 'Keymate', url: 'https://keymate.io' },
      alumniOf: { '@type': 'CollegeOrUniversity', name: 'Gebze Technical University' },
      homeLocation: { '@type': 'Place', name: site.location },
      email: `mailto:${site.email}`,
      image: `${site.url}/statue-poster.webp`,
      sameAs: [site.links.linkedin, site.links.github],
      knowsAbout: [
        'React',
        'TypeScript',
        'Next.js',
        'React Native',
        'Java',
        'Quarkus',
        'Keycloak',
        'Kafka',
        'Kubernetes',
      ],
    },
    {
      '@type': 'WebSite',
      '@id': `${site.url}/#website`,
      url: site.url,
      name: site.name,
      publisher: { '@id': `${site.url}/#person` },
    },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${display.variable}`}>
      <body>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <a
          href="#main"
          className="sr-only z-50 bg-ink px-4 py-3 font-semibold text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to content
        </a>
        {children}
        <Analytics />
      </body>
    </html>
  );
}

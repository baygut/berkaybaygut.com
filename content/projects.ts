export type Accent = 'ink' | 'blue' | 'yellow' | 'red' | 'paper';

export type Project = {
  name: string;
  kicker: string;
  description: string;
  href?: string;
  accent: Accent;
  wide?: boolean;
};

export const featured: Project[] = [
  {
    name: 'troofy',
    kicker: 'Electron · macOS',
    description:
      "Five AI agents plan and produce a brand's social content with the designer's own ChatGPT or Claude keys. 25 signed betas in four weeks, Sentry and Playwright in CI.",
    href: 'https://github.com/baygut/troofy-releases',
    accent: 'ink',
    wide: true,
  },
  {
    name: 'Marx Finance',
    kicker: '#3 Product of the Day',
    description: 'Agentic finance platform where AI trading agents discuss the markets in public.',
    href: 'https://marx.finance',
    accent: 'blue',
  },
  {
    name: 'Müdaim',
    kicker: 'PWA · Supabase',
    description:
      'Mobile-first barber booking with waitlists, chat and web push. Turkish and English.',
    href: 'https://mudaim.app',
    accent: 'paper',
  },
  {
    name: 'PadCursor',
    kicker: 'macOS · v1.4.0',
    description: 'Signed menu bar app that turns a PS5 DualSense controller into a mouse.',
    href: 'https://github.com/baygut/padcursor',
    accent: 'yellow',
  },
  {
    name: 'bosphorus',
    kicker: 'SwiftUI · TestFlight',
    description:
      'Claude answers questions about bank statements that never leave the phone, through a Cloudflare Worker MCP bridge with phone-signed answers.',
    accent: 'paper',
  },
  {
    name: 'O wu? Bu wu?',
    kicker: 'Next.js · Django · Cloud Run',
    description: 'Live quiz platform that handled 50K+ concurrent requests on GCP Cloud Run.',
    href: 'https://owubuwu-archive.vercel.app',
    accent: 'red',
    wide: true,
  },
];

export type SmallProject = { name: string; description: string; href?: string };

export const more: SmallProject[] = [
  {
    name: 'TROOF agency site and Studio',
    description:
      'Next.js 15, React Three Fiber, Framer Motion, plus a Supabase back office for content planning.',
    href: 'https://troofagency.com',
  },
  {
    name: 'react-native-subject-lift',
    description:
      'Open-source native module (Swift VisionKit, Kotlin ML Kit) with a Reanimated lift animation.',
    href: 'https://github.com/baygut/react-native-subject-lift',
  },
  {
    name: 'keycloak-saas-template',
    description: 'A Next.js starter with Keycloak and OpenFGA.',
  },
  {
    name: 'Sağdan Soldan',
    description: 'A news aggregator that clusters articles with embeddings.',
    href: 'https://sagdansoldan.com.tr',
  },
];

// Single source of truth for the site copy. Edit here, commit, and Vercel redeploys.

export const site = {
  name: 'Berkay Baygut',
  role: 'Frontend engineer',
  location: 'Istanbul, Turkey',
  relocation: 'Open to relocating. Needs visa sponsorship for the UK and EU.',
  url: 'https://berkaybaygut.com',
  email: 'berkaybaygut@gmail.com',
  links: {
    github: 'https://github.com/baygut',
    linkedin: 'https://linkedin.com/in/berkay-baygut-14482613a',
  },
  // TODO(berkay): replace with the tailored CV PDF you want to share (drop it in /public and use '/cv.pdf').
  cvUrl: 'https://drive.google.com/file/d/1GA9IB9ySjAVzlrAigBCLOsmNMEIUTLcn/view?usp=sharing',
  headline: 'Frontend engineer who ships products people use',
  intro:
    'React, TypeScript and Next.js up front. Java, Quarkus, Kafka and Kubernetes behind it. About 3 years shipping identity, banking and fintech products.',
  description:
    'Berkay Baygut is a product-minded frontend engineer (React, TypeScript, Next.js) who also works across the stack (Java, Quarkus, Kafka, Kubernetes).',
} as const;

export type Proof = {
  value: string;
  label: string;
  shape: 'circle' | 'square' | 'triangle' | 'ring';
};

export const proof: Proof[] = [
  { value: '1M+', label: 'Downloads. Ziraat Katılım Mobil, award-winning UX.', shape: 'circle' },
  { value: '500K+', label: 'Google Play downloads. BJK SuperApp, IAP and 2FA.', shape: 'square' },
  { value: '#3', label: 'Product of the Day on Product Hunt. Marx Finance.', shape: 'triangle' },
  { value: '50K+', label: 'Concurrent requests. O wu? Bu wu? live quiz.', shape: 'ring' },
];

export const about = {
  paragraphs: [
    "I'm a frontend engineer who cares about the details people feel: speed, focus states, and motion that helps instead of hides. I like owning a product from the first sketch to the release notes.",
    'Outside work I cook, I am learning the drums (still a beginner), and I keep a shelf of side projects that make me think differently.',
  ],
  education: 'B.Sc. Computer Engineering, Gebze Technical University (2019 to 2025)',
  leadership:
    'President of the GTU Computer Engineering Community. Led 25 people and ran a 300+ attendee conference (80% year-over-year growth).',
  certifications: [
    'Getting Started with OpenTelemetry (LFS148), The Linux Foundation, 07/2026',
    'McKinsey.org Forward Program, 06/2026',
  ],
  stack: [
    'TypeScript',
    'React',
    'Next.js',
    'React Native',
    'Tailwind',
    'Framer Motion',
    'GSAP',
    'three.js / R3F',
    'Storybook',
    'Playwright',
    'Jest',
    'Java',
    'Quarkus',
    'Keycloak',
    'Kafka',
    'PostgreSQL',
    'Supabase',
    'Docker',
    'Kubernetes',
    'OpenTelemetry',
    'Flutter',
    'Swift',
  ],
} as const;

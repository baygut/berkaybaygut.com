// Single-file micro-apps served from /public/tools/<slug>.html (rewritten to /tools/<slug>).
export type Tool = { slug: string; title: string; description: string };

export const tools: Tool[] = [
  { slug: 'flip-coin', title: 'Flip Coin', description: 'Simple coin flip game' },
  { slug: 'flappy-face', title: 'Flappy Face', description: 'Flappy Bird game with my face' },
  { slug: 'wave-length', title: 'wave-length', description: 'Micro-app' },
  { slug: 'codenames', title: 'Codenames', description: 'Micro-app' },
  { slug: 'snake', title: 'Snake', description: 'Snake game' },
];

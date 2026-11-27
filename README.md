# berkaybaygut.com

Personal site and hiring page. Next.js 15, TypeScript, Tailwind, three.js. Fully static: no database, no CMS. Content lives in this repository, so editing the site means committing to GitHub, and Vercel redeploys.

## Editing content

| What                                                      | Where                                                                                             |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Name, headline, intro, links, proof numbers, about, stack | `content/site.ts`                                                                                 |
| Experience                                                | `content/experience.ts`                                                                           |
| Featured and other projects                               | `content/projects.ts`                                                                             |
| Playground (VibeStore) apps                               | `content/playground.ts` plus `public/tools/<slug>.html` and an icon in `public/tools/<slug>.webp` |
| Blog posts                                                | `content/blog/<slug>.md` (frontmatter: `title`, `date`, `excerpt`, `tags`, `draft`)               |
| Resume                                                    | `resume/resume.tex`                                                                               |

Everything is typed, so `npm run build` catches a missing field.

## Resume

`resume/resume.tex` is the source of truth. On every push that touches `resume/`, the **Build resume** GitHub Action compiles it with LaTeX and commits the PDF to `public/resume.pdf`. The site shows it at `/resume` (`/cv` redirects there).

To build locally: `cd resume && latexmk -pdf resume.tex`.

## The statue

The hero is `public/me.glb` with a real-time paint simulation: three continuous streams pour red, yellow and blue paint, which flows down the mesh, drips off overhangs, splashes, and mixes like pigment.

- `components/statue/StatueStage.tsx`: server-renders a still (`public/statue-poster.webp`) and loads the live scene only after the visitor interacts, when the stage is on screen, motion is allowed, and a real GPU is present. Reduced motion, Save-Data, and software renderers keep the still.
- `components/statue/scene.ts`: three.js scene (lazy-loaded chunk).
- `components/statue/paint.worker.ts`: the simulation, in a Web Worker so it never blocks the page.

Append `?forceLive` to the URL to skip the GPU check when testing in a headless browser.

## Scripts

```bash
npm run dev     # local dev server
npm run build   # production build (type-checks and lints)
npm run start   # serve the production build
```

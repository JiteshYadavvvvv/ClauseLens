# ClauseLens

> **Spatial Contract X-Ray & Open-Source Contributor Foster Studio**  
> Expose hidden legal traps in spatial depth and guide open-source contributors from first fork to core steward—powered by React 19, Three.js, GSAP ScrollTrigger, Lenis, and Tailwind CSS v4.

![React](https://img.shields.io/badge/React-19.3-0E0E11?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-Strict-7C3AED?style=flat-square&logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F%20%2B%20Drei-0E0E11?style=flat-square&logo=threedotjs&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-059669?style=flat-square&logo=tailwindcss&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-ScrollTrigger%20%2B%20Lenis-D97706?style=flat-square)
![License](https://img.shields.io/badge/Privacy-100%25%20Client--Side-059669?style=flat-square)

---

## Live Demo

> **Live Preview:** `https://clauselens.example.com` *(Replace with your deployed Vercel / Cloudflare / Netlify URL)*  
> Zero backend required—every parser, diff engine, 3D refractive scene, and URL-compressed snapshot runs locally in the browser.

---

## Two Integrated Studios

### 1. FosterLens — Open-Source Contributor Journey Studio
- **3D Kinetic Growth Lattice (`FosterStage3D`)**: Four ascending frosted-glass `MeshPhysicalMaterial` stage nodes (**Discovery → First PR → Maintainer Track → Core Steward**) linked by `#7C3AED` splines with live completion-reactive scale, emissive pulse, and flow speed.
- **Preloaded Playbooks & Custom Tracks**: Ships with **Frontend Design System**, **CLI Tooling Repo**, and **AI SDK Integration**, plus `PlaybookModal` to create custom tracks and edit milestones or mentor check-in windows.
- **Momentum & Readiness Scoring (`fosterEngine`)**: Weighted `0–100` health momentum gauge, stage readiness calculation, spring-damped progress bar fills, and **On Track / Needs Mentor / Blocked** badges persisted to `localStorage`.
- **Mentor Studio & Repo Exports (`MentorDrawer` + `FosterExportBar`)**: Generates personalized onboarding welcomes, stalled-milestone check-in nudges, ready-to-paste `CONTRIBUTING.md` guides, GitHub Issue checklists, `.json` snapshots, and `#f=` URL-compressed share links.

### 2. ClauseLens — Spatial Contract X-Ray Auditor
- **3D Refractive Prism & Clause Helix (`PrismCanvas`)**: Multi-faceted `MeshTransmissionMaterial` core surrounded by a tilted helix of clause shards (`#7C3AED` high-risk crystals with glowing cores, `#D97706` amber prisms, clear glass safe tiles), an interactive 3D X-Ray scanner ring, a violet spline network linking related traps, and a full-scene laser pulse wave on every scan.
- **Deterministic Risk & Deadline Engine**: Splits raw contracts (`1.`, `1.1`, `Section 2`, plain paragraphs) and scores 7 trap categories (**IP Overreach**, **Auto-Renewal Traps**, **Unilateral Modifications**, **Broad Indemnity**, **Non-Compete Locks**, **Late Fee Spikes**, **Data Resale Rights**) while extracting time windows and monetary terms (`30 days`, `60-day notice`, `net 45`, `$5,000`, `18% APR`).
- **Side-by-Side Redline Diffs (`RedlineDiff` + `diffEngine`)**: Word-level LCS diff comparing original clauses against balanced fair rewrites in both **Split** and **Inline** modes with one-click copy.
- **Negotiation Email & Timeline (`NegotiationDrawer` + `emailBuilder`)**: Interactive horizontal notice/lock-in timeline and structured email generator (**Collaborative**, **Firm**, **Client-Friendly**) with `.txt`/`.md` download.
- **Optional Gemini Deep Analysis (`geminiAnalyzer` + `GeminiKeyModal`)**: Bring-your-own-key integration (`gemini-4-neon` via `x-goog-api-key`) stored exclusively in `sessionStorage`, with seamless automatic fallback to the local rule engine.
- **Portable Exports & Print Mode**: Paste or drag-and-drop `.txt`/`.md` files (`ContractModal`), export `.md` / `.json` reports, copy `deflate-raw` compressed `#c=` share URLs, or print clean `@media print` PDFs.

---

## Quickstart

```bash
git clone https://github.com/your-org/clauselens.git
cd clauselens
npm install
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite development server with HMR |
| `npm run build` | Run strict TypeScript check (`tsc -b`) and production Vite bundle |
| `npm run lint` | Lint all TypeScript and React files with `oxlint` |
| `npm run preview` | Preview the production build locally |

---

## Keyboard Shortcuts

| Key | Mode | Action |
| :--- | :--- | :--- |
| `1` – `4` | Foster Studio | Jump directly to stage **Discovery**, **First PR**, **Maintainer Track**, or **Core Steward** |
| `N` | Foster Studio | Open **Playbook & Milestone Studio** to add milestones or create a custom track |
| `J` / `K` | Clause Audit | Rapid-jump to the **next** or **previous** flagged contract trap |
| `Esc` | Global | Close the active slide-over drawer or modal |

---

## Architecture Overview

```text
src/
├── App.tsx                       Workspace shell, keyboard shortcuts, scroll & URL hydration
├── index.css                     Tailwind v4 theme tokens, @media print & reduced-motion rules
├── types/
│   ├── clause.ts                 ContractAudit, AnalyzedClause, TrapMatch, ExtractedDeadline
│   └── foster.ts                 FosterStage, FosterPlaybook, FosterMetrics, BlockerTag
├── data/
│   ├── riskLexicon.ts            Weighted regex/phrase rules & sentence snippet extractors
│   ├── sampleContracts.ts        3 realistic contract presets (8–10 clauses each)
│   └── fosterPlaybooks.ts        3 preloaded contributor foster playbooks
├── lib/
│   ├── scroll.ts                 Lenis smooth scroll synced with GSAP ScrollTrigger & ticker
│   ├── clauseSplitter.ts         Section/numbered/plain-paragraph contract parser
│   ├── riskScorer.ts             0–1 clause scoring & 0–100 contract grading (A–F)
│   ├── plainTranslator.ts        Plain-English summaries for flagged & safe clauses
│   ├── counterGenerator.ts       Context-aware balanced counter-clause rewrites
│   ├── deadlineExtractor.ts      Time window, net term, currency, and APR parser
│   ├── diffEngine.ts             Word-level LCS diff engine for redline comparison
│   ├── emailBuilder.ts           Tone-aware negotiation email builder (.txt / .md)
│   ├── auditEngine.ts            End-to-end analyzeContract pipeline & localStorage state
│   ├── geminiAnalyzer.ts         Optional session-scoped Gemini API deep review + fallback
│   ├── shareState.ts             deflate-raw URL hash compression & Markdown/JSON exports
│   ├── fosterEngine.ts           Momentum/readiness scoring & localStorage persistence
│   └── fosterShare.ts            deflate-raw Foster snapshot URLs & CONTRIBUTING.md builder
└── components/
    ├── StudioGrid.tsx            1px architectural columns & monochrome SVG studio grain
    ├── StudioCursor.tsx          Spring-damped custom ring cursor (hidden on touch devices)
    ├── StudioHeader.tsx          1px bordered studio header with live X/Y/Z telemetry
    ├── PrismCanvas.tsx           3D refractive prism, shard helix, X-Ray ring & laser pulse
    ├── KineticHero.tsx           Masked GSAP line-reveal hero & magnetic scroll trigger
    ├── ClauseWalkthrough.tsx     Asymmetric scroll layout wired to 3D ScrollTrigger focus lock
    ├── ClauseCard.tsx            Frosted clause panel, inline marks, deadlines & RedlineDiff
    ├── RedlineDiff.tsx           Split & inline word-diff viewer with instant copy
    ├── TelemetryRail.tsx         Viewport-edge risk tick rail & J/K trap navigation
    ├── ContractModal.tsx         Drag-and-drop .txt/.md studio with live risk preview
    ├── NegotiationDrawer.tsx     Redline diffs, horizontal notice timeline & email generator
    ├── GeminiKeyModal.tsx        Session-only API key modal with privacy notice & clear button
    ├── ExportBar.tsx             Contract Markdown, JSON, compressed URL & Print actions
    ├── FosterStage3D.tsx         3D kinetic growth lattice with 2D non-WebGL/print fallback
    ├── FosterHero.tsx            Foster masked hero, playbook switcher & momentum gauge
    ├── FosterTimeline.tsx        Spring-damped vertical/horizontal timeline & blocker badges
    ├── MentorDrawer.tsx          Welcome/nudge generator, CONTRIBUTING.md & Issue checklists
    ├── PlaybookModal.tsx         Custom foster track & milestone/check-in editor
    └── FosterExportBar.tsx       CONTRIBUTING.md, .json snapshot & compressed #f= sharing
```

---

## Accessibility, Print & Privacy

- **Reduced Motion**: Honors `prefers-reduced-motion: reduce` across CSS transitions, GSAP timelines, Lenis scrolling, and Three.js `useFrame` loops.
- **Print-Ready Audits**: Dedicated `@media print` styling hides interactive canvas chrome and renders crisp white-paper clause audits and 2D stage lattice summaries.
- **Zero Server Storage**: Contract texts, foster progress, and optional Gemini API keys stay strictly inside your browser (`localStorage`, `sessionStorage`, and compressed URL hashes).


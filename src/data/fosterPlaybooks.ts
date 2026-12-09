import type { FosterPlaybook, FosterStage } from '../types/foster'

export const FOSTER_STAGES: readonly FosterStage[] = [
  'Discovery',
  'First PR',
  'Maintainer Track',
  'Core Steward',
]

export const FOSTER_PLAYBOOKS: FosterPlaybook[] = [
  {
    id: 'frontend-design-system',
    name: 'Frontend Design System',
    category: 'UI & Accessibility',
    repoSlug: 'acme-ui/prism-kit',
    summary:
      'Guide contributors from Storybook setup and accessible primitive PRs to token governance and design-system stewardship.',
    currentStage: 'Discovery',
    milestones: [
      {
        id: 'fds-m1',
        stage: 'Discovery',
        title: 'Run Local Storybook & Token Build',
        description:
          'Clone repo, install workspace dependencies, build CSS design tokens, and inspect visual regression harness.',
        weight: 12,
        estimatedHours: 2,
        completed: true,
      },
      {
        id: 'fds-m2',
        stage: 'Discovery',
        title: 'Audit Good-First-Issue a11y Backlog',
        description:
          'Reproduce two open focus-ring or keyboard-navigation issues and document reproduction steps.',
        weight: 13,
        estimatedHours: 3,
        completed: true,
      },
      {
        id: 'fds-m3',
        stage: 'First PR',
        title: 'Ship Accessible Dialog Focus-Trap Fix',
        description:
          'Implement Escape-key dismissal and focus restoration with unit and Playwright keyboard tests.',
        weight: 20,
        estimatedHours: 5,
        completed: false,
      },
      {
        id: 'fds-m4',
        stage: 'First PR',
        title: 'Pass Visual Snapshot & Contrast Gate',
        description:
          'Verify WCAG AA contrast across light/dark tokens and update approved Chromatic snapshots.',
        weight: 15,
        estimatedHours: 2,
        completed: false,
      },
      {
        id: 'fds-m5',
        stage: 'Maintainer Track',
        title: 'Review 8 Community Component PRs',
        description:
          'Provide actionable accessibility, API naming, and bundle-size feedback on external pull requests.',
        weight: 20,
        estimatedHours: 8,
        completed: false,
      },
      {
        id: 'fds-m6',
        stage: 'Maintainer Track',
        title: 'Coordinate SemVer Token Deprecation',
        description:
          'Publish codemod migration notes and deprecation warnings for legacy spacing aliases.',
        weight: 15,
        estimatedHours: 4,
        completed: false,
      },
      {
        id: 'fds-m7',
        stage: 'Core Steward',
        title: 'Author v4 Composable Primitives RFC',
        description:
          'Lead architecture RFC for headless primitive layering and mentor two incoming contributors.',
        weight: 25,
        estimatedHours: 10,
        completed: false,
      },
    ],
    blockers: [
      {
        id: 'fds-b1',
        stage: 'First PR',
        label: 'Flaky Visual Snapshots',
        severity: 'medium',
        mitigation:
          'Pin font-rendering container image in CI and disable CSS transitions in snapshot mode.',
        resolved: false,
      },
      {
        id: 'fds-b2',
        stage: 'First PR',
        label: 'WCAG Focus Trap Regression',
        severity: 'high',
        mitigation:
          'Guard portal mount timing with an inert attribute check and test nested popovers.',
        resolved: false,
      },
      {
        id: 'fds-b3',
        stage: 'Maintainer Track',
        label: 'Breaking Token Rename Risk',
        severity: 'medium',
        mitigation:
          'Keep backward-compatible CSS custom property fallbacks for one minor release cycle.',
        resolved: false,
      },
    ],
    checkIns: [
      {
        id: 'fds-c1',
        stage: 'Discovery',
        title: 'Repo Architecture & Token Pairing',
        cadence: 'Within 48h of onboarding',
        windowHours: 48,
        prompt:
          'Walk through workspace packages, token compiler, and first candidate issue.',
        completed: true,
        lastCheckInAt: '2026-12-07T15:00:00Z',
      },
      {
        id: 'fds-c2',
        stage: 'First PR',
        title: 'Accessible PR Walkthrough',
        cadence: '48h after draft PR opens',
        windowHours: 48,
        prompt:
          'Review ARIA attributes, keyboard edge cases, and snapshot diffs together.',
        completed: false,
      },
      {
        id: 'fds-c3',
        stage: 'Maintainer Track',
        title: 'Triage Calibration Sync',
        cadence: 'Bi-weekly (14 days)',
        windowHours: 336,
        prompt:
          'Align on review tone, breaking-change thresholds, and release cadence.',
        completed: false,
      },
      {
        id: 'fds-c4',
        stage: 'Core Steward',
        title: 'Governance & Roadmap Review',
        cadence: 'Monthly (30 days)',
        windowHours: 720,
        prompt:
          'Evaluate RFC consensus, contributor pipeline health, and major release readiness.',
        completed: false,
      },
    ],
  },
  {
    id: 'cli-tooling-repo',
    name: 'CLI Tooling Repo',
    category: 'Developer Tooling',
    repoSlug: 'devtools/forge-cli',
    summary:
      'Onboard systems contributors through command-line flag implementation, cross-OS CI triage, and release-train ownership.',
    currentStage: 'First PR',
    milestones: [
      {
        id: 'cli-m1',
        stage: 'Discovery',
        title: 'Build CLI Binary & Fixture Runner',
        description:
          'Link local binary, run integration fixtures, and inspect argument parser AST.',
        weight: 12,
        estimatedHours: 2,
        completed: true,
      },
      {
        id: 'cli-m2',
        stage: 'Discovery',
        title: 'Trace Error Exit-Code Taxonomy',
        description:
          'Document current non-zero exit codes across config, network, and validation failures.',
        weight: 12,
        estimatedHours: 2,
        completed: true,
      },
      {
        id: 'cli-m3',
        stage: 'First PR',
        title: 'Add --json Machine Output Mode',
        description:
          'Implement structured JSON stdout streaming without polluting stderr progress logs.',
        weight: 22,
        estimatedHours: 6,
        completed: true,
      },
      {
        id: 'cli-m4',
        stage: 'First PR',
        title: 'Add Cross-Platform Path Normalization Tests',
        description:
          'Cover POSIX and Windows UNC paths in temporary workspace integration suites.',
        weight: 16,
        estimatedHours: 3,
        completed: false,
      },
      {
        id: 'cli-m5',
        stage: 'Maintainer Track',
        title: 'Stabilize Matrix CI & Release Dry-Runs',
        description:
          'Triage flaky Windows/macOS runners and verify reproducible tarball checksums.',
        weight: 20,
        estimatedHours: 7,
        completed: false,
      },
      {
        id: 'cli-m6',
        stage: 'Core Steward',
        title: 'Own Plugin Hook Stability Contract',
        description:
          'Publish v2 plugin lifecycle guarantees and lead security advisory responses.',
        weight: 24,
        estimatedHours: 9,
        completed: false,
      },
    ],
    blockers: [
      {
        id: 'cli-b1',
        stage: 'First PR',
        label: 'Windows Path Separator Bug',
        severity: 'high',
        mitigation:
          'Normalize glob inputs with posix separators before matching ignore rules.',
        resolved: false,
      },
      {
        id: 'cli-b2',
        stage: 'Maintainer Track',
        label: 'Slow Integration Matrix',
        severity: 'medium',
        mitigation:
          'Cache prebuilt fixture tarballs per lockfile hash across OS matrix jobs.',
        resolved: false,
      },
      {
        id: 'cli-b3',
        stage: 'Core Steward',
        label: 'Binary Signing Pipeline Access',
        severity: 'low',
        mitigation:
          'Use ephemeral OIDC provenance attestations via protected release tags.',
        resolved: false,
      },
    ],
    checkIns: [
      {
        id: 'cli-c1',
        stage: 'Discovery',
        title: 'Architecture & Command Graph Intro',
        cadence: 'Within 48h of onboarding',
        windowHours: 48,
        prompt:
          'Review subcommand registration, telemetry opt-out, and fixture harness.',
        completed: true,
        lastCheckInAt: '2026-12-06T10:30:00Z',
      },
      {
        id: 'cli-c2',
        stage: 'First PR',
        title: 'CLI UX & Exit Code Review',
        cadence: '72h after PR submission',
        windowHours: 72,
        prompt:
          'Inspect stdout/stderr separation, help text clarity, and edge cases.',
        completed: false,
      },
      {
        id: 'cli-c3',
        stage: 'Maintainer Track',
        title: 'Release Cut & CI Health Sync',
        cadence: 'Weekly (7 days)',
        windowHours: 168,
        prompt:
          'Walk through changelog automation, canary tags, and issue backlog.',
        completed: false,
      },
      {
        id: 'cli-c4',
        stage: 'Core Steward',
        title: 'Security & Deprecation Council',
        cadence: 'Monthly (30 days)',
        windowHours: 720,
        prompt:
          'Review CVE response drills, plugin API compatibility, and maintainer rotation.',
        completed: false,
      },
    ],
  },
  {
    id: 'ai-sdk-integration',
    name: 'AI SDK Integration',
    category: 'AI & Streaming Runtime',
    repoSlug: 'openstack-ai/stream-sdk',
    summary:
      'Foster contributors into streaming transport adapters, deterministic provider mocks, and cross-runtime SDK stewardship.',
    currentStage: 'Maintainer Track',
    milestones: [
      {
        id: 'sdk-m1',
        stage: 'Discovery',
        title: 'Trace SSE Stream Decoder Pipeline',
        description:
          'Inspect chunk framing, abort signal propagation, and backpressure behavior.',
        weight: 12,
        estimatedHours: 2,
        completed: true,
      },
      {
        id: 'sdk-m2',
        stage: 'First PR',
        title: 'Ship Exponential Backoff Retry Middleware',
        description:
          'Handle HTTP 429/503 retries cleanly with AbortController cancellation tests.',
        weight: 18,
        estimatedHours: 4,
        completed: true,
      },
      {
        id: 'sdk-m3',
        stage: 'First PR',
        title: 'Normalize Tool-Call Delta Schemas',
        description:
          'Unify partial JSON argument streaming across three model provider adapters.',
        weight: 18,
        estimatedHours: 5,
        completed: true,
      },
      {
        id: 'sdk-m4',
        stage: 'Maintainer Track',
        title: 'Audit Edge Runtime Compatibility',
        description:
          'Eliminate Node-only Buffer assumptions across Cloudflare Workers and Deno tests.',
        weight: 20,
        estimatedHours: 6,
        completed: true,
      },
      {
        id: 'sdk-m5',
        stage: 'Maintainer Track',
        title: 'Lead Provider Adapter PR Reviews',
        description:
          'Review six community adapter PRs against strict streaming conformance suites.',
        weight: 18,
        estimatedHours: 7,
        completed: false,
      },
      {
        id: 'sdk-m6',
        stage: 'Core Steward',
        title: 'Publish Streaming Protocol v2 Spec',
        description:
          'Define multimodal chunk framing spec and host weekly contributor office hours.',
        weight: 26,
        estimatedHours: 10,
        completed: false,
      },
    ],
    blockers: [
      {
        id: 'sdk-b1',
        stage: 'First PR',
        label: 'SSE Backpressure Leak',
        severity: 'high',
        mitigation:
          'Cancel underlying ReadableStream reader immediately on downstream abort.',
        resolved: true,
      },
      {
        id: 'sdk-b2',
        stage: 'Maintainer Track',
        label: 'Provider Schema Drift',
        severity: 'medium',
        mitigation:
          'Run nightly contract-fixture checks against recorded provider response snapshots.',
        resolved: false,
      },
      {
        id: 'sdk-b3',
        stage: 'Maintainer Track',
        label: 'Edge Runtime Polyfill Gap',
        severity: 'low',
        mitigation:
          'Use Web Crypto and TextDecoderStream primitives exclusively in core runtime.',
        resolved: false,
      },
    ],
    checkIns: [
      {
        id: 'sdk-c1',
        stage: 'Discovery',
        title: 'Runtime & Transport Deep Dive',
        cadence: 'Within 48h of onboarding',
        windowHours: 48,
        prompt:
          'Walk through adapter interfaces, stream framing, and mock test server.',
        completed: true,
        lastCheckInAt: '2026-12-03T18:00:00Z',
      },
      {
        id: 'sdk-c2',
        stage: 'First PR',
        title: 'Retry & Abort Semantics Check-In',
        cadence: '48h after draft PR opens',
        windowHours: 48,
        prompt:
          'Validate stream cancellation guarantees and timeout error taxonomy.',
        completed: true,
        lastCheckInAt: '2026-12-05T16:15:00Z',
      },
      {
        id: 'sdk-c3',
        stage: 'Maintainer Track',
        title: 'Adapter Conformance Sync',
        cadence: 'Weekly (7 days)',
        windowHours: 168,
        prompt:
          'Review community provider PRs, bundle budgets, and conformance failures.',
        completed: false,
      },
      {
        id: 'sdk-c4',
        stage: 'Core Steward',
        title: 'Spec Governance & Office Hours',
        cadence: 'Bi-weekly (14 days)',
        windowHours: 336,
        prompt:
          'Align on v2 streaming spec milestones and mentor new track maintainers.',
        completed: false,
      },
    ],
  },
]


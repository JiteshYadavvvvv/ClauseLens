import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  Check,
  Copy,
  Download,
  FileText,
  GitPullRequest,
  MessageSquareHeart,
  Sparkles,
  X,
} from 'lucide-react'
import { FOSTER_STAGES } from '../data/fosterPlaybooks'
import { copyText, downloadTextFile, slugifyFilename } from '../lib/shareState'
import type { FosterMetrics, FosterPlaybook } from '../types/foster'

export interface MentorDrawerProps {
  isOpen: boolean
  playbook: FosterPlaybook
  metrics: FosterMetrics
  onClose: () => void
  onToggleCheckIn?: (checkInId: string) => void
  onToggleBlocker?: (blockerId: string) => void
}

type MentorTab = 'messages' | 'contributing' | 'issue'
type NudgeTone = 'Warm' | 'Actionable'

function buildWelcomeMessage(
  playbook: FosterPlaybook,
  contributorHandle: string,
  mentorHandle: string,
  tone: NudgeTone,
): string {
  const contributor = contributorHandle.trim() || '@contributor'
  const mentor = mentorHandle.trim() || '@maintainer'
  const stageMilestones = playbook.milestones.filter(
    (item) => item.stage === playbook.currentStage && !item.completed,
  )
  const nextMilestone = stageMilestones[0] ?? playbook.milestones[0]
  const nextCheckIn =
    playbook.checkIns.find(
      (item) => item.stage === playbook.currentStage && !item.completed,
    ) ?? playbook.checkIns[0]

  const greeting =
    tone === 'Warm'
      ? `Welcome to **${playbook.repoSlug}**, ${contributor}! We're thrilled to foster your journey through the **${playbook.name}** track.`
      : `Hey ${contributor}, welcome to **${playbook.repoSlug}** (**${playbook.name}** track). Here is your active roadmap starting in **${playbook.currentStage}**.`

  const milestoneLine = nextMilestone
    ? `- **First Focus (${nextMilestone.estimatedHours}h est.):** \`${nextMilestone.title}\` — ${nextMilestone.description}`
    : `- **First Focus:** Review the open backlog in \`${playbook.repoSlug}\` and claim an introductory issue.`

  const checkInLine = nextCheckIn
    ? `- **Mentor Sync (${nextCheckIn.cadence}):** ${nextCheckIn.title} (${nextCheckIn.prompt})`
    : `- **Mentor Sync:** Ping ${mentor} whenever your draft PR is ready for feedback.`

  return `${greeting}\n\n${milestoneLine}\n${checkInLine}\n\nFeel free to tag ${mentor} directly on your draft PR or discussion thread anytime you hit a snag!`
}

function buildStalledNudge(
  playbook: FosterPlaybook,
  metrics: FosterMetrics,
  contributorHandle: string,
  mentorHandle: string,
  tone: NudgeTone,
): string {
  const contributor = contributorHandle.trim() || '@contributor'
  const mentor = mentorHandle.trim() || '@maintainer'

  const currentIdx = FOSTER_STAGES.indexOf(playbook.currentStage)
  const stalledMilestones = playbook.milestones.filter(
    (item) =>
      !item.completed && FOSTER_STAGES.indexOf(item.stage) <= currentIdx,
  )
  const openBlockers = playbook.blockers.filter(
    (item) =>
      !item.resolved && FOSTER_STAGES.indexOf(item.stage) <= currentIdx,
  )
  const pendingCheckIn = playbook.checkIns.find(
    (item) => item.stage === playbook.currentStage && !item.completed,
  )

  const opener =
    tone === 'Warm'
      ? `Hey ${contributor} — checking in on your **${playbook.name}** progress (${playbook.currentStage} · Momentum ${metrics.momentumScore}/100)!`
      : `Hi ${contributor} — quick status nudge on **${playbook.repoSlug}** (${playbook.currentStage} · Readiness ${metrics.readinessScore}%).`

  const stalledBlock =
    stalledMilestones.length > 0
      ? `**Pending Milestones:**\n${stalledMilestones
          .map(
            (m) =>
              `- [ ] **${m.title}** (${m.stage}, ~${m.estimatedHours}h) — ${m.description}`,
          )
          .join('\n')}`
      : `All milestones through **${playbook.currentStage}** are checked off — ready to review promotion to **${metrics.nextStage ?? 'Core Steward'}**!`

  const blockerBlock =
    openBlockers.length > 0
      ? `\n\n**Active Blockers & Mitigations:**\n${openBlockers
          .map(
            (b) => `- **${b.label}** (${b.severity}): ${b.mitigation}`,
          )
          .join('\n')}`
      : ''

  const pairingClose = pendingCheckIn
    ? `\n\nWant to schedule your **${pendingCheckIn.title}** (${pendingCheckIn.cadence}) with ${mentor}? Reply with two time windows or drop a draft link so we can keep momentum moving!`
    : `\n\nLet ${mentor} know if anything is blocking your next step so we can pair on it.`

  return `${opener}\n\n${stalledBlock}${blockerBlock}${pairingClose}`
}

function buildContributingMarkdown(playbook: FosterPlaybook): string {
  const lines: string[] = [
    `# Contributing to ${playbook.name} (\`${playbook.repoSlug}\`)`,
    '',
    playbook.summary,
    '',
    '## Contributor Foster Journey',
    '',
  ]

  for (const stage of FOSTER_STAGES) {
    const milestones = playbook.milestones.filter((m) => m.stage === stage)
    const checkIns = playbook.checkIns.filter((c) => c.stage === stage)
    const blockers = playbook.blockers.filter((b) => b.stage === stage)

    lines.push(`### ${stage}`)
    lines.push('')

    if (milestones.length > 0) {
      lines.push('**Milestones:**')
      for (const m of milestones) {
        lines.push(
          `- **${m.title}** (~${m.estimatedHours}h · ${m.weight} pts): ${m.description}`,
        )
      }
      lines.push('')
    }

    if (checkIns.length > 0) {
      lines.push('**Mentor Check-In Windows:**')
      for (const c of checkIns) {
        lines.push(`- **${c.title}** (${c.cadence}): ${c.prompt}`)
      }
      lines.push('')
    }

    if (blockers.length > 0) {
      lines.push('**Common Pitfalls & Mitigations:**')
      for (const b of blockers) {
        lines.push(`- **${b.label}**: ${b.mitigation}`)
      }
      lines.push('')
    }
  }

  return lines.join('\n')
}

function buildGitHubIssueChecklist(
  playbook: FosterPlaybook,
  contributorHandle: string,
  mentorHandle: string,
): string {
  const contributor = contributorHandle.trim() || '@contributor'
  const mentor = mentorHandle.trim() || '@maintainer'

  const lines: string[] = [
    `# Contributor Onboarding: ${playbook.name} (${contributor})`,
    '',
    `- **Repository:** \`${playbook.repoSlug}\``,
    `- **Track:** ${playbook.name} (${playbook.category})`,
    `- **Current Stage:** ${playbook.currentStage}`,
    `- **Assigned Mentor:** ${mentor}`,
    '',
    '## Stage Checklists',
    '',
  ]

  for (const stage of FOSTER_STAGES) {
    const milestones = playbook.milestones.filter((m) => m.stage === stage)
    const checkIns = playbook.checkIns.filter((c) => c.stage === stage)
    if (milestones.length === 0 && checkIns.length === 0) {
      continue
    }

    lines.push(`### ${stage}`)
    for (const m of milestones) {
      lines.push(
        `- [${m.completed ? 'x' : ' '}] **${m.title}** (~${m.estimatedHours}h) — ${m.description}`,
      )
    }
    for (const c of checkIns) {
      lines.push(
        `- [${c.completed ? 'x' : ' '}] Mentor Check-In: **${c.title}** (${c.cadence})`,
      )
    }
    lines.push('')
  }

  const openBlockers = playbook.blockers.filter((b) => !b.resolved)
  if (openBlockers.length > 0) {
    lines.push('## Known Blockers to Watch')
    for (const b of openBlockers) {
      lines.push(`- **${b.label}** (\`${b.severity}\`): ${b.mitigation}`)
    }
    lines.push('')
  }

  return lines.join('\n')
}

function MentorDrawerContent({
  playbook,
  metrics,
  onClose,
  onToggleCheckIn,
  onToggleBlocker,
}: Omit<MentorDrawerProps, 'isOpen'>) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)
  const timerRef = useRef<number | null>(null)

  const [activeTab, setActiveTab] = useState<MentorTab>('messages')
  const [tone, setTone] = useState<NudgeTone>('Warm')
  const [contributorHandle, setContributorHandle] = useState('@alex-dev')
  const [mentorHandle, setMentorHandle] = useState('@core-mentor')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

  const welcomeMessage = useMemo(
    () =>
      buildWelcomeMessage(playbook, contributorHandle, mentorHandle, tone),
    [playbook, contributorHandle, mentorHandle, tone],
  )

  const stalledNudge = useMemo(
    () =>
      buildStalledNudge(
        playbook,
        metrics,
        contributorHandle,
        mentorHandle,
        tone,
      ),
    [playbook, metrics, contributorHandle, mentorHandle, tone],
  )

  const contributingMd = useMemo(
    () => buildContributingMarkdown(playbook),
    [playbook],
  )

  const issueChecklistMd = useMemo(
    () =>
      buildGitHubIssueChecklist(playbook, contributorHandle, mentorHandle),
    [playbook, contributorHandle, mentorHandle],
  )

  const animateClose = useCallback(() => {
    if (closingRef.current) {
      return
    }
    closingRef.current = true

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion || !panelRef.current || !backdropRef.current) {
      onClose()
      return
    }

    gsap.to(backdropRef.current, {
      opacity: 0,
      duration: 0.2,
      ease: 'power2.in',
    })
    gsap.to(panelRef.current, {
      xPercent: 100,
      duration: 0.25,
      ease: 'power3.in',
      onComplete: onClose,
    })
  }, [onClose])

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set(backdropRef.current, { opacity: 1 })
        gsap.set(panelRef.current, { xPercent: 0 })
        return
      }

      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.26, ease: 'power2.out' },
      )
      gsap.fromTo(
        panelRef.current,
        { xPercent: 100 },
        { xPercent: 0, duration: 0.4, ease: 'power4.out' },
      )
    })

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        animateClose()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      ctx.revert()
      window.removeEventListener('keydown', onKeyDown)
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [animateClose])

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyText(value)
    if (!ok) {
      return
    }
    setCopiedKey(key)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setCopiedKey(null)
    }, 1800)
  }

  const pendingCheckIns = playbook.checkIns.filter((item) => !item.completed)
  const openBlockers = playbook.blockers.filter((item) => !item.resolved)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mentor communications and onboarding export drawer"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        ref={backdropRef}
        onClick={animateClose}
        className="fixed inset-0 bg-ink/25 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        data-lenis-prevent
        className="relative z-10 flex h-full w-full max-w-5xl flex-col border-l border-border bg-white/90 shadow-2xl backdrop-blur-2xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="inline-block h-2.5 w-2.5 bg-violet" />
            <div>
              <h2 className="font-sans text-sm font-bold tracking-[0.12em] text-ink uppercase">
                Mentor Studio & Onboarding Kit
              </h2>
              <p className="font-mono text-[11px] text-muted">
                {playbook.name} ({playbook.repoSlug}) · Momentum{' '}
                {metrics.momentumScore}/100
              </p>
            </div>
          </div>

          <button
            type="button"
            data-cursor="active"
            aria-label="Close mentor drawer"
            onClick={animateClose}
            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-surface text-ink transition-colors hover:border-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <nav
          aria-label="Mentor studio views"
          className="flex overflow-x-auto border-b border-border bg-background/75 px-4 sm:px-6"
        >
          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('messages')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'messages'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <MessageSquareHeart className="h-3.5 w-3.5" />
            <span>Welcome & Nudges</span>
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('contributing')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'contributing'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>CONTRIBUTING.md</span>
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('issue')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'issue'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <GitPullRequest className="h-3.5 w-3.5" />
            <span>GitHub Issue Checklist</span>
          </button>
        </nav>

        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mb-5 grid grid-cols-1 gap-3 border border-border bg-surface p-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="mentor-contributor-handle"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Contributor Handle
              </label>
              <input
                id="mentor-contributor-handle"
                type="text"
                value={contributorHandle}
                onChange={(event) => setContributorHandle(event.target.value)}
                className="w-full border border-border bg-background/60 px-3 py-1.5 font-mono text-xs text-ink outline-none focus:border-violet"
              />
            </div>

            <div>
              <label
                htmlFor="mentor-maintainer-handle"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Mentor Handle
              </label>
              <input
                id="mentor-maintainer-handle"
                type="text"
                value={mentorHandle}
                onChange={(event) => setMentorHandle(event.target.value)}
                className="w-full border border-border bg-background/60 px-3 py-1.5 font-mono text-xs text-ink outline-none focus:border-violet"
              />
            </div>

            <div>
              <span className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                Message Tone
              </span>
              <div className="flex border border-border bg-background/60">
                {(['Warm', 'Actionable'] as NudgeTone[]).map((option) => (
                  <button
                    key={option}
                    type="button"
                    data-cursor="active"
                    onClick={() => setTone(option)}
                    className={`flex-1 py-1.5 font-mono text-[10px] uppercase transition-colors ${
                      tone === option
                        ? 'bg-violet text-white'
                        : 'text-muted hover:text-ink'
                    }`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeTab === 'messages' && (
            <div className="space-y-6">
              <div className="border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-4 py-2.5">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-[0.14em] text-ink uppercase">
                    <Sparkles className="h-3.5 w-3.5 text-violet" />
                    <span>Personalized Onboarding Welcome</span>
                  </span>

                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() => void handleCopy('welcome', welcomeMessage)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                      copiedKey === 'welcome'
                        ? 'border-emerald/45 bg-emerald/10 text-emerald'
                        : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                    }`}
                  >
                    {copiedKey === 'welcome' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Welcome</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Welcome</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed text-ink">
                  {welcomeMessage}
                </pre>
              </div>

              <div className="border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-4 py-2.5">
                  <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-amber uppercase">
                    Stalled-Milestone Check-In Nudge
                  </span>

                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() => void handleCopy('nudge', stalledNudge)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                      copiedKey === 'nudge'
                        ? 'border-emerald/45 bg-emerald/10 text-emerald'
                        : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                    }`}
                  >
                    {copiedKey === 'nudge' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Nudge</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Nudge</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="whitespace-pre-wrap p-4 font-mono text-xs leading-relaxed text-ink">
                  {stalledNudge}
                </pre>
              </div>

              {(pendingCheckIns.length > 0 || openBlockers.length > 0) &&
                (onToggleCheckIn || onToggleBlocker) && (
                  <div className="grid grid-cols-1 gap-4 border border-border bg-surface p-4 sm:grid-cols-2">
                    {onToggleCheckIn && pendingCheckIns.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                          Pending Check-Ins
                        </div>
                        {pendingCheckIns.map((checkIn) => (
                          <button
                            key={checkIn.id}
                            type="button"
                            data-cursor="active"
                            onClick={() => onToggleCheckIn(checkIn.id)}
                            className="flex w-full items-center justify-between border border-border bg-background/60 px-3 py-2 text-left font-mono text-[11px] text-ink transition-colors hover:border-emerald hover:text-emerald"
                          >
                            <span>{checkIn.title}</span>
                            <span className="text-[10px] uppercase text-violet">
                              Mark Logged
                            </span>
                          </button>
                        ))}
                      </div>
                    )}

                    {onToggleBlocker && openBlockers.length > 0 && (
                      <div className="space-y-2">
                        <div className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                          Active Blockers
                        </div>
                        {openBlockers.map((blocker) => (
                          <button
                            key={blocker.id}
                            type="button"
                            data-cursor="active"
                            onClick={() => onToggleBlocker(blocker.id)}
                            className="flex w-full items-center justify-between border border-border bg-background/60 px-3 py-2 text-left font-mono text-[11px] text-ink transition-colors hover:border-emerald hover:text-emerald"
                          >
                            <span>{blocker.label}</span>
                            <span className="text-[10px] uppercase text-amber">
                              Resolve
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
            </div>
          )}

          {activeTab === 'contributing' && (
            <div className="border border-border bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-4 py-2.5">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ink uppercase">
                  Ready-to-Paste CONTRIBUTING.md Section
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() =>
                      void handleCopy('contributing', contributingMd)
                    }
                    className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                      copiedKey === 'contributing'
                        ? 'border-emerald/45 bg-emerald/10 text-emerald'
                        : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                    }`}
                  >
                    {copiedKey === 'contributing' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied CONTRIBUTING.md</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy CONTRIBUTING.md</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() =>
                      downloadTextFile(
                        'CONTRIBUTING.md',
                        contributingMd,
                        'text/markdown;charset=utf-8',
                      )
                    }
                    className="inline-flex items-center gap-1 border border-border bg-surface px-2.5 py-1 font-mono text-[10px] text-ink uppercase hover:border-violet hover:text-violet"
                  >
                    <Download className="h-3 w-3" />
                    <span>.MD</span>
                  </button>
                </div>
              </div>

              <pre className="max-h-[440px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-ink">
                {contributingMd}
              </pre>
            </div>
          )}

          {activeTab === 'issue' && (
            <div className="border border-border bg-surface">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-4 py-2.5">
                <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-ink uppercase">
                  GitHub Issue Onboarding Checklist
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() => void handleCopy('issue', issueChecklistMd)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                      copiedKey === 'issue'
                        ? 'border-emerald/45 bg-emerald/10 text-emerald'
                        : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                    }`}
                  >
                    {copiedKey === 'issue' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Issue</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Issue Checklist</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() =>
                      downloadTextFile(
                        `${slugifyFilename(playbook.name)}-onboarding-issue.md`,
                        issueChecklistMd,
                        'text/markdown;charset=utf-8',
                      )
                    }
                    className="inline-flex items-center gap-1 border border-border bg-surface px-2.5 py-1 font-mono text-[10px] text-ink uppercase hover:border-violet hover:text-violet"
                  >
                    <Download className="h-3 w-3" />
                    <span>.MD</span>
                  </button>
                </div>
              </div>

              <pre className="max-h-[440px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-ink">
                {issueChecklistMd}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function MentorDrawer({ isOpen, ...rest }: MentorDrawerProps) {
  if (!isOpen) {
    return null
  }
  return <MentorDrawerContent {...rest} />
}


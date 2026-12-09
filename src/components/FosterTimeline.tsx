import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  Check,
  CheckCircle2,
  Circle,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import { FOSTER_STAGES } from '../data/fosterPlaybooks'
import type {
  BlockerTag,
  FosterMetrics,
  FosterPlaybook,
  FosterStage,
  MentorCheckInWindow,
  MilestoneItem,
  StageBreakdown,
} from '../types/foster'

export interface FosterTimelineProps {
  playbook: FosterPlaybook
  metrics: FosterMetrics
  activeStage: FosterStage
  onSelectStage: (stage: FosterStage) => void
  onToggleMilestone: (milestoneId: string) => void
  onToggleBlocker: (blockerId: string) => void
  onToggleCheckIn: (checkInId: string) => void
  onAdvanceStage?: () => void
}

type StageHealthStatus = 'On Track' | 'Needs Mentor' | 'Blocked'

const STATUS_BADGE_STYLE: Record<StageHealthStatus, string> = {
  'On Track': 'border-emerald/35 bg-emerald/10 text-emerald',
  'Needs Mentor': 'border-amber/35 bg-amber/10 text-amber',
  Blocked: 'border-violet/35 bg-violet/10 text-violet',
}

const BLOCKER_SEVERITY_STYLE = {
  high: 'border-violet/35 bg-violet/10 text-violet',
  medium: 'border-amber/35 bg-amber/10 text-amber',
  low: 'border-border bg-background text-muted',
}

function getStageStatus(
  stage: FosterStage,
  breakdown: StageBreakdown,
  blockers: BlockerTag[],
  checkIns: MentorCheckInWindow[],
): StageHealthStatus {
  const stageBlockers = blockers.filter(
    (item) => item.stage === stage && !item.resolved,
  )
  const hasHighBlocker = stageBlockers.some((item) => item.severity === 'high')
  if (hasHighBlocker) {
    return 'Blocked'
  }

  const stageCheckIns = checkIns.filter((item) => item.stage === stage)
  const pendingCheckIn =
    stageCheckIns.length > 0 && stageCheckIns.every((item) => !item.completed)

  if (
    stageBlockers.length > 0 ||
    (breakdown.completionRatio > 0 && pendingCheckIn)
  ) {
    return 'Needs Mentor'
  }

  return 'On Track'
}

function SpringProgressBar({
  targetPercent,
  barColorClass = 'bg-violet',
}: {
  targetPercent: number
  barColorClass?: string
}) {
  const fillRef = useRef<HTMLDivElement>(null)
  const springRef = useRef({ value: targetPercent, velocity: 0 })

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion) {
      springRef.current.value = targetPercent
      springRef.current.velocity = 0
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, targetPercent / 100))})`
      }
      return
    }

    let rafId = 0
    let lastTime = performance.now()
    const stiffness = 210
    const damping = 18

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const state = springRef.current
      const force = (targetPercent - state.value) * stiffness
      const friction = state.velocity * damping
      state.velocity += (force - friction) * dt
      state.value += state.velocity * dt

      const clampedRatio = Math.min(1, Math.max(0, state.value / 100))
      if (fillRef.current) {
        fillRef.current.style.transform = `scaleX(${clampedRatio})`
      }

      const settled =
        Math.abs(targetPercent - state.value) < 0.08 &&
        Math.abs(state.velocity) < 0.08

      if (settled) {
        state.value = targetPercent
        state.velocity = 0
        if (fillRef.current) {
          fillRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, targetPercent / 100))})`
        }
        return
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => {
      window.cancelAnimationFrame(rafId)
    }
  }, [targetPercent])

  return (
    <div className="h-1.5 w-full overflow-hidden bg-border/80">
      <div
        ref={fillRef}
        style={{
          transform: `scaleX(${Math.min(1, Math.max(0, targetPercent / 100))})`,
        }}
        className={`h-full w-full origin-left ${barColorClass}`}
      />
    </div>
  )
}

export function FosterTimeline({
  playbook,
  metrics,
  activeStage,
  onSelectStage,
  onToggleMilestone,
  onToggleBlocker,
  onToggleCheckIn,
  onAdvanceStage,
}: FosterTimelineProps) {
  const timelineRef = useRef<HTMLElement>(null)
  const [viewMode, setViewMode] = useState<'stage' | 'all'>('stage')

  const breakdownByStage = useMemo(
    () => new Map(metrics.stageBreakdowns.map((item) => [item.stage, item])),
    [metrics.stageBreakdowns],
  )

  const visibleStages = useMemo(
    () => (viewMode === 'all' ? FOSTER_STAGES : [activeStage]),
    [activeStage, viewMode],
  )

  useEffect(() => {
    const container = timelineRef.current
    if (!container) {
      return
    }

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray<HTMLElement>('.foster-stagger-card')
      if (cards.length === 0) {
        return
      }

      if (reducedMotion) {
        gsap.set(cards, { y: 0, opacity: 1 })
        return
      }

      gsap.fromTo(
        cards,
        { y: 14, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.42,
          stagger: 0.05,
          ease: 'power3.out',
          overwrite: 'auto',
        },
      )
    }, container)

    return () => {
      ctx.revert()
    }
  }, [activeStage, playbook.id, viewMode])

  const renderMilestoneCard = (milestone: MilestoneItem) => (
    <button
      key={milestone.id}
      type="button"
      data-cursor="active"
      onClick={() => onToggleMilestone(milestone.id)}
      className={`foster-stagger-card group flex w-full items-start gap-3.5 border p-4 text-left transition-colors ${
        milestone.completed
          ? 'border-emerald/35 bg-emerald/[0.04]'
          : 'border-border bg-surface hover:border-violet/45'
      }`}
    >
      <span className="mt-0.5 shrink-0">
        {milestone.completed ? (
          <CheckCircle2 className="h-4.5 w-4.5 text-emerald" />
        ) : (
          <Circle className="h-4.5 w-4.5 text-muted transition-colors group-hover:text-violet" />
        )}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span
            className={`font-sans text-sm font-semibold ${
              milestone.completed ? 'text-ink/75 line-through' : 'text-ink'
            }`}
          >
            {milestone.title}
          </span>
          <span className="font-mono text-[10px] tabular-nums text-muted">
            {milestone.estimatedHours}h · +{milestone.weight} pts
          </span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          {milestone.description}
        </p>
      </div>
    </button>
  )

  return (
    <section
      ref={timelineRef}
      aria-label="Foster milestone timeline"
      className="py-12 print:py-4 sm:py-16"
    >
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-border/75 py-3">
        <div className="font-mono text-[11px] tracking-[0.14em] text-muted uppercase">
          01 // Contributor Stage Progression & Milestone Timeline
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div className="flex border border-border bg-surface">
            <button
              type="button"
              data-cursor="active"
              onClick={() => setViewMode('stage')}
              className={`border-r border-border px-3 py-1 font-mono text-[10px] uppercase transition-colors ${
                viewMode === 'stage'
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Active Stage
            </button>
            <button
              type="button"
              data-cursor="active"
              onClick={() => setViewMode('all')}
              className={`px-3 py-1 font-mono text-[10px] uppercase transition-colors ${
                viewMode === 'all'
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              All 4 Stages
            </button>
          </div>

          {onAdvanceStage && metrics.readyForNextStage && metrics.nextStage && (
            <button
              type="button"
              data-cursor="active"
              onClick={onAdvanceStage}
              className="inline-flex items-center gap-1.5 border border-emerald bg-emerald px-3.5 py-1.5 font-mono text-[10px] font-semibold tracking-wider text-white uppercase transition-colors hover:bg-ink hover:border-ink"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Promote to {metrics.nextStage}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <div className="mb-8 border border-border bg-surface p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tracking-[0.14em] uppercase">
          <span className="text-muted">Overall Playbook Momentum</span>
          <span className="font-semibold text-ink tabular-nums">
            {metrics.milestoneProgress}% Weighted Milestones · Momentum{' '}
            {metrics.momentumScore}/100
          </span>
        </div>

        <SpringProgressBar targetPercent={metrics.milestoneProgress} />

        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {FOSTER_STAGES.map((stage, index) => {
            const breakdown = breakdownByStage.get(stage) ?? {
              stage,
              completedMilestones: 0,
              totalMilestones: 0,
              completionRatio: 0,
              openBlockers: 0,
              completedCheckIns: 0,
              totalCheckIns: 0,
              stageReady: false,
            }
            const status = getStageStatus(
              stage,
              breakdown,
              playbook.blockers,
              playbook.checkIns,
            )
            const isSelected = stage === activeStage
            const pct = Math.round(breakdown.completionRatio * 100)

            return (
              <button
                key={stage}
                type="button"
                data-cursor="active"
                onClick={() => onSelectStage(stage)}
                className={`flex flex-col justify-between border p-4 text-left transition-all ${
                  isSelected
                    ? 'border-violet bg-violet/[0.04] shadow-xs'
                    : 'border-border bg-background/60 hover:border-ink/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-muted">
                    0{index + 1}
                  </span>
                  <span
                    className={`border px-2 py-0.5 font-mono text-[9px] font-medium uppercase ${STATUS_BADGE_STYLE[status]}`}
                  >
                    {status}
                  </span>
                </div>

                <div className="mt-2.5 font-sans text-sm font-semibold text-ink">
                  {stage}
                </div>

                <div className="mt-3 space-y-1.5">
                  <SpringProgressBar
                    targetPercent={pct}
                    barColorClass={
                      breakdown.stageReady ? 'bg-emerald' : 'bg-violet'
                    }
                  />
                  <div className="flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
                    <span>
                      {breakdown.completedMilestones}/{breakdown.totalMilestones}{' '}
                      done
                    </span>
                    <span>{pct}%</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>

      <div className="relative space-y-8 border-l border-border pl-5 sm:pl-8">
        {visibleStages.map((stage) => {
          const breakdown = breakdownByStage.get(stage) ?? {
            stage,
            completedMilestones: 0,
            totalMilestones: 0,
            completionRatio: 0,
            openBlockers: 0,
            completedCheckIns: 0,
            totalCheckIns: 0,
            stageReady: false,
          }
          const stageMilestones = playbook.milestones.filter(
            (m) => m.stage === stage,
          )
          const stageBlockers = playbook.blockers.filter(
            (b) => b.stage === stage,
          )
          const stageCheckIns = playbook.checkIns.filter(
            (c) => c.stage === stage,
          )
          const status = getStageStatus(
            stage,
            breakdown,
            playbook.blockers,
            playbook.checkIns,
          )
          const stagePercent = Math.round(breakdown.completionRatio * 100)

          return (
            <div key={stage} className="relative">
              <span
                className={`absolute -left-[25px] top-6 h-2.5 w-2.5 rounded-full border-2 border-white sm:-left-[37px] ${
                  stage === activeStage
                    ? 'bg-violet shadow-[0_0_10px_rgba(124,58,237,0.65)]'
                    : 'bg-border'
                }`}
              />

              <div className="border border-border bg-surface p-4 print:break-inside-avoid sm:p-6">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="font-sans text-lg font-semibold tracking-tight text-ink sm:text-xl">
                        {stage}
                      </h2>
                      <span
                        className={`border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase ${STATUS_BADGE_STYLE[status]}`}
                      >
                        {status}
                      </span>
                      {playbook.currentStage === stage && (
                        <span className="border border-ink bg-ink px-2 py-0.5 font-mono text-[9px] text-white uppercase">
                          Current Track
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="w-full sm:w-52">
                    <div className="mb-1 flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
                      <span>Stage Progress</span>
                      <span>{stagePercent}%</span>
                    </div>
                    <SpringProgressBar
                      targetPercent={stagePercent}
                      barColorClass={
                        breakdown.stageReady ? 'bg-emerald' : 'bg-violet'
                      }
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="space-y-2.5 lg:col-span-7">
                    <div className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                      Milestone Checklist ({breakdown.completedMilestones}/
                      {breakdown.totalMilestones})
                    </div>
                    {stageMilestones.map(renderMilestoneCard)}
                  </div>

                  <div className="space-y-5 lg:col-span-5">
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                        <ShieldAlert className="h-3.5 w-3.5 text-amber" />
                        <span>Blocker Tags ({stageBlockers.length})</span>
                      </div>

                      {stageBlockers.length === 0 ? (
                        <div className="foster-stagger-card border border-dashed border-border bg-background/60 p-3.5 font-mono text-[11px] text-muted">
                          No blockers logged for {stage}.
                        </div>
                      ) : (
                        stageBlockers.map((blocker) => (
                          <div
                            key={blocker.id}
                            className={`foster-stagger-card border p-3.5 ${
                              blocker.resolved
                                ? 'border-border bg-background/50 opacity-70'
                                : 'border-border bg-background/80'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 font-sans text-xs font-semibold text-ink">
                                <AlertTriangle
                                  className={`h-3.5 w-3.5 ${
                                    blocker.resolved
                                      ? 'text-emerald'
                                      : blocker.severity === 'high'
                                        ? 'text-violet'
                                        : 'text-amber'
                                  }`}
                                />
                                <span
                                  className={
                                    blocker.resolved ? 'line-through' : ''
                                  }
                                >
                                  {blocker.label}
                                </span>
                              </span>

                              <button
                                type="button"
                                data-cursor="active"
                                onClick={() => onToggleBlocker(blocker.id)}
                                className={`border px-2 py-0.5 font-mono text-[9px] uppercase transition-colors ${
                                  blocker.resolved
                                    ? 'border-emerald/35 bg-emerald/10 text-emerald'
                                    : BLOCKER_SEVERITY_STYLE[blocker.severity]
                                }`}
                              >
                                {blocker.resolved
                                  ? 'Resolved'
                                  : `${blocker.severity} · Resolve`}
                              </button>
                            </div>
                            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
                              {blocker.mitigation}
                            </p>
                          </div>
                        ))
                      )}
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                        <CalendarClock className="h-3.5 w-3.5 text-violet" />
                        <span>Mentor Check-In Windows</span>
                      </div>

                      {stageCheckIns.map((checkIn) => (
                        <button
                          key={checkIn.id}
                          type="button"
                          data-cursor="active"
                          onClick={() => onToggleCheckIn(checkIn.id)}
                          className={`foster-stagger-card flex w-full items-start justify-between gap-3 border p-3.5 text-left transition-colors ${
                            checkIn.completed
                              ? 'border-emerald/35 bg-emerald/[0.04]'
                              : 'border-border bg-surface hover:border-violet/45'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-sans text-xs font-semibold text-ink">
                                {checkIn.title}
                              </span>
                              <span className="font-mono text-[10px] text-violet">
                                {checkIn.cadence}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] leading-relaxed text-muted">
                              {checkIn.prompt}
                            </p>
                          </div>

                          <span
                            className={`inline-flex shrink-0 items-center gap-1 border px-2 py-0.5 font-mono text-[9px] uppercase ${
                              checkIn.completed
                                ? 'border-emerald/40 bg-emerald/10 text-emerald'
                                : 'border-border bg-background text-muted'
                            }`}
                          >
                            {checkIn.completed && <Check className="h-3 w-3" />}
                            <span>
                              {checkIn.completed ? 'Logged' : 'Log Sync'}
                            </span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}


import { useEffect, useRef } from 'react'
import gsap from 'gsap'
import { ArrowDown, GitBranch, Layers } from 'lucide-react'
import type { FosterMetrics, FosterPlaybook, FosterStage } from '../types/foster'
import { FosterStage3D } from './FosterStage3D'

export interface FosterHeroProps {
  playbook: FosterPlaybook
  playbooks: FosterPlaybook[]
  metrics: FosterMetrics
  activeStage: FosterStage
  onSelectPlaybook: (playbookId: string) => void
  onSelectStage: (stage: FosterStage) => void
  onExploreTimeline?: () => void
}

const HEADLINE_LINES = [
  { text: 'NURTURE', accent: false },
  { text: 'CONTRIBUTORS', accent: true },
  { text: 'FROM FIRST FORK', accent: false },
  { text: 'TO CORE STEWARD', accent: false },
]

const READINESS_BADGE: Record<FosterMetrics['readinessLevel'], string> = {
  'not-ready': 'border-amber/35 bg-amber/10 text-amber',
  emerging: 'border-violet/35 bg-violet/10 text-violet',
  ready: 'border-emerald/35 bg-emerald/10 text-emerald',
  exemplary: 'border-emerald bg-emerald text-white',
}

export function FosterHero({
  playbook,
  playbooks,
  metrics,
  activeStage,
  onSelectPlaybook,
  onSelectStage,
  onExploreTimeline,
}: FosterHeroProps) {
  const heroRef = useRef<HTMLElement>(null)
  const momentumNumberRef = useRef<HTMLSpanElement>(null)
  const gaugeArcRef = useRef<SVGCircleElement>(null)

  const circumference = 2 * Math.PI * 42

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set('.foster-hero-line', { yPercent: 0, opacity: 1 })
        gsap.set('.foster-hero-fade', { y: 0, opacity: 1 })
        return
      }

      gsap.fromTo(
        '.foster-hero-line',
        { yPercent: 112, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.85,
          stagger: 0.08,
          ease: 'power4.out',
        },
      )

      gsap.fromTo(
        '.foster-hero-fade',
        { y: 16, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.7,
          delay: 0.25,
          stagger: 0.08,
          ease: 'power3.out',
        },
      )
    }, heroRef)

    return () => {
      ctx.revert()
    }
  }, [])

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    const targetOffset =
      circumference - (metrics.momentumScore / 100) * circumference

    if (reducedMotion) {
      if (momentumNumberRef.current) {
        momentumNumberRef.current.textContent = String(
          metrics.momentumScore,
        ).padStart(2, '0')
      }
      if (gaugeArcRef.current) {
        gaugeArcRef.current.style.strokeDashoffset = String(targetOffset)
      }
      return
    }

    const currentVal = Number(momentumNumberRef.current?.textContent ?? 0)
    const state = { val: Number.isFinite(currentVal) ? currentVal : 0 }

    const ctx = gsap.context(() => {
      gsap.to(state, {
        val: metrics.momentumScore,
        duration: 0.75,
        ease: 'power3.out',
        onUpdate: () => {
          if (momentumNumberRef.current) {
            momentumNumberRef.current.textContent = String(
              Math.round(state.val),
            ).padStart(2, '0')
          }
        },
      })

      if (gaugeArcRef.current) {
        gsap.to(gaugeArcRef.current, {
          strokeDashoffset: targetOffset,
          duration: 0.85,
          ease: 'elastic.out(1, 0.75)',
        })
      }
    }, heroRef)

    return () => {
      ctx.revert()
    }
  }, [circumference, metrics.momentumScore])

  return (
    <section
      ref={heroRef}
      className="relative border-b border-border/75 pt-32 pb-12 print:py-6 sm:pt-28 sm:pb-16"
    >
      <div className="foster-hero-fade mb-6 flex flex-wrap items-center justify-between gap-3 border-y border-border/75 py-2.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase sm:text-[11px]">
        <span className="inline-flex items-center gap-2">
          <GitBranch className="h-3.5 w-3.5 text-violet" />
          <span>00 // Open-Source Contributor Foster Studio</span>
        </span>
        <span className="text-ink">
          {playbook.repoSlug} · {playbook.category}
        </span>
      </div>

      <div className="foster-hero-fade mb-8 flex flex-wrap items-center gap-2">
        <span className="mr-1 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
          Playbook:
        </span>
        {playbooks.map((item) => {
          const isActive = item.id === playbook.id
          return (
            <button
              key={item.id}
              type="button"
              data-cursor="active"
              onClick={() => onSelectPlaybook(item.id)}
              className={`inline-flex min-h-[40px] touch-manipulation items-center gap-2 border px-3.5 py-1.5 font-mono text-[11px] tracking-wider uppercase transition-colors ${
                isActive
                  ? 'border-ink bg-ink text-white'
                  : 'border-border bg-surface text-muted hover:border-violet hover:text-ink'
              }`}
            >
              <span>{item.name}</span>
              <span
                className={`px-1.5 py-0.5 text-[9px] ${
                  isActive
                    ? 'bg-violet text-white'
                    : 'bg-background text-muted'
                }`}
              >
                {item.currentStage}
              </span>
            </button>
          )
        })}
      </div>

      <h1 className="mb-10 font-sans text-[clamp(2.25rem,6.8vw,5.75rem)] font-bold uppercase leading-[0.9] tracking-[-0.05em] text-ink">
        {HEADLINE_LINES.map((line) => (
          <span key={line.text} className="block overflow-hidden pb-1">
            <span
              className={`foster-hero-line block will-change-transform ${
                line.accent ? 'text-violet' : 'text-ink'
              }`}
            >
              {line.text}
            </span>
          </span>
        ))}
      </h1>

      <div className="foster-hero-fade grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col justify-between border border-border bg-surface p-6 lg:col-span-5">
          <div className="flex items-start justify-between gap-4 border-b border-border pb-5">
            <div>
              <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
                Health Momentum Gauge
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span
                  ref={momentumNumberRef}
                  className="font-mono text-4xl font-bold tabular-nums text-ink"
                >
                  {String(metrics.momentumScore).padStart(2, '0')}
                </span>
                <span className="font-mono text-xs text-muted">/ 100</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {playbook.summary}
              </p>
            </div>

            <svg
              viewBox="0 0 100 100"
              className="h-24 w-24 shrink-0 -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#E4E4E9"
                strokeWidth="6"
              />
              <circle
                ref={gaugeArcRef}
                cx="50"
                cy="50"
                r="42"
                fill="none"
                stroke="#7C3AED"
                strokeWidth="6"
                strokeLinecap="square"
                strokeDasharray={circumference}
                strokeDashoffset={
                  circumference -
                  (metrics.momentumScore / 100) * circumference
                }
              />
            </svg>
          </div>

          <div className="my-5 grid grid-cols-3 border border-border bg-background/60">
            <div className="border-r border-border p-3">
              <div className="font-mono text-[9px] tracking-wider text-muted uppercase">
                Readiness
              </div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-ink">
                {metrics.readinessScore}%
              </div>
            </div>

            <div className="border-r border-border p-3">
              <div className="font-mono text-[9px] tracking-wider text-muted uppercase">
                Milestones
              </div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-violet">
                {metrics.milestoneProgress}%
              </div>
            </div>

            <div className="p-3">
              <div className="font-mono text-[9px] tracking-wider text-muted uppercase">
                Open Blockers
              </div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber">
                {metrics.openBlockersCount}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <span
              className={`border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase ${READINESS_BADGE[metrics.readinessLevel]}`}
            >
              Readiness: {metrics.readinessLevel.replace('-', ' ')}
            </span>

            {onExploreTimeline && (
              <button
                type="button"
                data-cursor="active"
                onClick={onExploreTimeline}
                className="inline-flex min-h-[42px] touch-manipulation items-center gap-2 border border-ink bg-ink px-4 py-2 font-mono text-[11px] font-medium tracking-wider text-white uppercase transition-colors hover:border-violet hover:bg-violet print:hidden"
              >
                <span>Milestone Timeline</span>
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col border border-border bg-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-border px-4 py-2.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
            <span className="inline-flex items-center gap-1.5 text-ink">
              <Layers className="h-3.5 w-3.5 text-violet" />
              <span>3D Kinetic Growth Lattice</span>
            </span>
            <span>Focus: {activeStage}</span>
          </div>

          <FosterStage3D
            metrics={metrics}
            activeStage={activeStage}
            onSelectStage={onSelectStage}
            className="h-[320px] flex-1 sm:h-[360px]"
          />
        </div>
      </div>
    </section>
  )
}


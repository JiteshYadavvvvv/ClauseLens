import { useEffect, useRef, type MouseEvent } from 'react'
import gsap from 'gsap'
import { ArrowDown } from 'lucide-react'
import type { FullContractAudit } from '../lib/auditEngine'

export interface KineticHeroProps {
  audit: FullContractAudit
  onExplore: () => void
}

const HEADLINE_LINES = [
  { text: 'EXPOSE', accent: false },
  { text: 'HIDDEN TRAPS', accent: true },
  { text: 'IN SPATIAL', accent: false },
  { text: 'DEPTH', accent: false },
]

export function KineticHero({ audit, onExplore }: KineticHeroProps) {
  const heroRef = useRef<HTMLElement>(null)
  const magnetRef = useRef<HTMLButtonElement>(null)
  const magnetInnerRef = useRef<HTMLSpanElement>(null)

  const clausesCountRef = useRef<HTMLSpanElement>(null)
  const highCountRef = useRef<HTMLSpanElement>(null)
  const deadlinesCountRef = useRef<HTMLSpanElement>(null)
  const safeCountRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    const ctx = gsap.context(() => {
      if (reducedMotion) {
        gsap.set('.hero-line', { yPercent: 0, opacity: 1 })
        gsap.set('.hero-meta', { y: 0, opacity: 1 })
        return
      }

      gsap.fromTo(
        '.hero-line',
        { yPercent: 112, opacity: 0 },
        {
          yPercent: 0,
          opacity: 1,
          duration: 0.9,
          stagger: 0.085,
          ease: 'power4.out',
        },
      )

      gsap.fromTo(
        '.hero-meta',
        { y: 18, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.75,
          delay: 0.32,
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
    const targets: Array<{
      el: HTMLSpanElement | null
      value: number
    }> = [
      { el: clausesCountRef.current, value: audit.clauses.length },
      { el: highCountRef.current, value: audit.counts.high },
      { el: deadlinesCountRef.current, value: audit.deadlines.length },
      { el: safeCountRef.current, value: audit.counts.low },
    ]

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion) {
      for (const item of targets) {
        if (item.el) {
          item.el.textContent = String(item.value).padStart(2, '0')
        }
      }
      return
    }

    const tweenState = targets.map((item) => {
      const current = Number(item.el?.textContent ?? 0)
      return {
        el: item.el,
        val: Number.isFinite(current) ? current : 0,
        end: item.value,
      }
    })

    const ctx = gsap.context(() => {
      for (const entry of tweenState) {
        if (!entry.el) {
          continue
        }
        gsap.to(entry, {
          val: entry.end,
          duration: 0.7,
          ease: 'power2.out',
          onUpdate: () => {
            if (entry.el) {
              entry.el.textContent = String(Math.round(entry.val)).padStart(
                2,
                '0',
              )
            }
          },
        })
      }
    }, heroRef)

    return () => {
      ctx.revert()
    }
  }, [
    audit.id,
    audit.clauses.length,
    audit.counts.high,
    audit.deadlines.length,
    audit.counts.low,
  ])

  const handleMagnetMove = (event: MouseEvent<HTMLButtonElement>) => {
    const button = magnetRef.current
    const inner = magnetInnerRef.current
    if (!button || !inner) {
      return
    }

    const rect = button.getBoundingClientRect()
    const offsetX = event.clientX - (rect.left + rect.width / 2)
    const offsetY = event.clientY - (rect.top + rect.height / 2)

    gsap.to(button, {
      x: offsetX * 0.28,
      y: offsetY * 0.28,
      duration: 0.35,
      ease: 'power3.out',
      overwrite: 'auto',
    })
    gsap.to(inner, {
      x: offsetX * 0.14,
      y: offsetY * 0.14,
      duration: 0.35,
      ease: 'power3.out',
      overwrite: 'auto',
    })
  }

  const handleMagnetLeave = () => {
    if (magnetRef.current) {
      gsap.to(magnetRef.current, {
        x: 0,
        y: 0,
        duration: 0.55,
        ease: 'elastic.out(1, 0.45)',
        overwrite: 'auto',
      })
    }
    if (magnetInnerRef.current) {
      gsap.to(magnetInnerRef.current, {
        x: 0,
        y: 0,
        duration: 0.55,
        ease: 'elastic.out(1, 0.45)',
        overwrite: 'auto',
      })
    }
  }

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-screen flex-col justify-between border-b border-border/65 pt-36 pb-10 print:min-h-0 print:py-8 sm:pt-32 sm:pb-14"
    >
      <div className="hero-meta flex flex-wrap items-center justify-between gap-2 border-y border-border/75 py-2.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase sm:gap-4 sm:text-[11px]">
        <span>00 // SPATIAL CONTRACT TELEMETRY</span>
        <span className="text-ink">{audit.title}</span>
      </div>

      <div className="my-auto py-8 sm:py-14">
        <h1 className="font-sans text-[clamp(2.35rem,9.5vw,7.5rem)] font-bold uppercase leading-[0.88] tracking-[-0.05em] text-ink print:text-4xl print:leading-tight">
          {HEADLINE_LINES.map((line) => (
            <span key={line.text} className="block overflow-hidden pb-1">
              <span
                className={`hero-line block will-change-transform ${
                  line.accent ? 'text-violet' : 'text-ink'
                }`}
              >
                {line.text}
              </span>
            </span>
          ))}
        </h1>
      </div>

      <div className="hero-meta flex flex-col items-stretch justify-between gap-6 lg:flex-row lg:items-end">
        <div className="grid grid-cols-2 border border-border bg-surface/90 backdrop-blur-xs sm:grid-cols-4">
          <div className="border-r border-b border-border px-5 py-3.5 sm:border-b-0">
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              Clauses
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
              <span ref={clausesCountRef}>00</span>
            </div>
          </div>

          <div className="border-b border-border px-5 py-3.5 sm:border-r sm:border-b-0">
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              High Traps
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-violet">
              <span ref={highCountRef}>00</span>
            </div>
          </div>

          <div className="border-r border-border px-5 py-3.5">
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              Deadlines
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber">
              <span ref={deadlinesCountRef}>00</span>
            </div>
          </div>

          <div className="px-5 py-3.5">
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              Safe Terms
            </div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald">
              <span ref={safeCountRef}>00</span>
            </div>
          </div>
        </div>

        <button
          ref={magnetRef}
          type="button"
          data-cursor="active"
          onClick={onExplore}
          onMouseMove={handleMagnetMove}
          onMouseLeave={handleMagnetLeave}
          className="group relative inline-flex items-center justify-between gap-4 border border-ink bg-ink px-6 py-4 font-mono text-xs font-medium tracking-[0.14em] text-white uppercase transition-colors hover:border-violet hover:bg-violet print:hidden"
        >
          <span ref={magnetInnerRef} className="flex items-center gap-3">
            <span>Inspect Clauses</span>
            <ArrowDown className="h-4 w-4 transition-transform duration-300 group-hover:translate-y-0.5" />
          </span>
        </button>
      </div>
    </section>
  )
}


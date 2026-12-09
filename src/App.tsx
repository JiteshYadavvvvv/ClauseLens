import { useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { KineticHero } from './components/KineticHero'
import { PrismCanvas } from './components/PrismCanvas'
import { StudioCursor } from './components/StudioCursor'
import { StudioGrid } from './components/StudioGrid'
import { StudioHeader } from './components/StudioHeader'
import { SAMPLE_CONTRACTS } from './data/sampleContracts'
import { analyzeContract } from './lib/auditEngine'
import { initScroll, type ScrollController } from './lib/scroll'
import type { RiskLevel } from './types/clause'

const RISK_BADGE_STYLES: Record<RiskLevel, string> = {
  high: 'text-violet border-violet/30 bg-violet/5',
  medium: 'text-amber border-amber/30 bg-amber/5',
  low: 'text-emerald border-emerald/30 bg-emerald/5',
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const clausesSectionRef = useRef<HTMLDivElement>(null)
  const scrollControllerRef = useRef<ScrollController | null>(null)
  const [activePresetId, setActivePresetId] = useState(SAMPLE_CONTRACTS[0].id)
  const [activeClauseId, setActiveClauseId] = useState<string | null>(null)

  const activePreset = useMemo(
    () =>
      SAMPLE_CONTRACTS.find((preset) => preset.id === activePresetId) ??
      SAMPLE_CONTRACTS[0],
    [activePresetId],
  )

  const audit = useMemo(
    () => analyzeContract(activePreset.name, activePreset.text),
    [activePreset.name, activePreset.text],
  )

  useEffect(() => {
    const scroll = initScroll()
    scrollControllerRef.current = scroll

    const ctx = gsap.context(() => {
      if (progressRef.current && containerRef.current) {
        gsap.fromTo(
          progressRef.current,
          { scaleX: 0 },
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: containerRef.current,
              start: 'top top',
              end: 'bottom bottom',
              scrub: true,
            },
          },
        )
      }
    }, containerRef)

    return () => {
      ctx.revert()
      scroll.destroy()
      scrollControllerRef.current = null
    }
  }, [])

  const handleSelectPreset = (presetId: string) => {
    setActiveClauseId(null)
    setActivePresetId(presetId)
  }

  const handleExplore = () => {
    if (!clausesSectionRef.current) {
      return
    }
    if (scrollControllerRef.current) {
      scrollControllerRef.current.lenis.scrollTo(clausesSectionRef.current, {
        offset: -72,
      })
      return
    }
    clausesSectionRef.current.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <div ref={containerRef} className="relative min-h-screen bg-background text-ink">
      <StudioGrid />
      <PrismCanvas
        audit={audit}
        activeClauseId={activeClauseId}
        pulseKey={audit.id}
      />
      <StudioCursor />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 bg-border/60">
        <div
          ref={progressRef}
          className="h-full origin-left scale-x-0 bg-violet"
        />
      </div>

      <StudioHeader
        audit={audit}
        presets={SAMPLE_CONTRACTS}
        activePresetId={activePreset.id}
        onSelectPreset={handleSelectPreset}
      />

      <main className="relative z-10 mx-auto max-w-7xl px-6">
        <KineticHero audit={audit} onExplore={handleExplore} />

        <div ref={clausesSectionRef}>
          {audit.clauses.map((clause) => (
            <section
              key={clause.id}
              className="flex min-h-[70vh] flex-col justify-center border-b border-border/65 py-20 last:border-b-0"
            >
              <div
                data-cursor="active"
                onMouseEnter={() => setActiveClauseId(clause.id)}
                onMouseLeave={() => setActiveClauseId(null)}
                className="max-w-xl border border-border bg-surface/90 p-8 shadow-xs backdrop-blur-xs transition-colors hover:border-violet/40"
              >
                <div className="mb-4 flex items-center gap-3">
                  <span className="font-mono text-xs text-muted">
                    {String(clause.index).padStart(2, '0')}
                  </span>
                  <span
                    className={`border px-2.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wider ${RISK_BADGE_STYLES[clause.risk]}`}
                  >
                    {clause.risk}
                  </span>
                </div>
                <h2 className="text-xl font-semibold tracking-tight text-ink">
                  {clause.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {clause.summary}
                </p>
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  )
}

export default App

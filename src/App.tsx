import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ClauseWalkthrough } from './components/ClauseWalkthrough'
import { KineticHero } from './components/KineticHero'
import { PrismCanvas } from './components/PrismCanvas'
import { StudioCursor } from './components/StudioCursor'
import { StudioGrid } from './components/StudioGrid'
import { StudioHeader } from './components/StudioHeader'
import { TelemetryRail } from './components/TelemetryRail'
import { SAMPLE_CONTRACTS } from './data/sampleContracts'
import { analyzeContract } from './lib/auditEngine'
import { initScroll, type ScrollController } from './lib/scroll'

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

  const handleSelectPreset = useCallback((presetId: string) => {
    setActiveClauseId(null)
    setActivePresetId(presetId)
  }, [])

  const handleExplore = useCallback(() => {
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
  }, [])

  const handleSelectClause = useCallback((clauseId: string) => {
    setActiveClauseId(clauseId)
    const target = document.querySelector<HTMLElement>(
      `[data-clause-id="${clauseId}"]`,
    )
    if (!target) {
      return
    }
    if (scrollControllerRef.current) {
      const rect = target.getBoundingClientRect()
      const targetTop =
        window.scrollY + rect.top - (window.innerHeight - rect.height) / 2
      scrollControllerRef.current.lenis.scrollTo(Math.max(0, targetTop))
      return
    }
    target.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [])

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

      <TelemetryRail
        clauses={audit.clauses}
        activeClauseId={activeClauseId}
        onSelectClause={handleSelectClause}
      />

      <main className="relative z-10 mx-auto max-w-7xl px-6">
        <KineticHero audit={audit} onExplore={handleExplore} />

        <div ref={clausesSectionRef}>
          <ClauseWalkthrough
            audit={audit}
            activeClauseId={activeClauseId}
            onActiveClauseChange={setActiveClauseId}
          />
        </div>
      </main>
    </div>
  )
}

export default App

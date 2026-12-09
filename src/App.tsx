import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import { PrismCanvas } from './components/PrismCanvas'
import { StudioCursor } from './components/StudioCursor'
import { StudioGrid } from './components/StudioGrid'
import { SAMPLE_CONTRACTS } from './data/sampleContracts'
import { analyzeContract } from './lib/auditEngine'
import { initScroll } from './lib/scroll'

const TEST_SECTIONS = [
  {
    index: '01',
    label: 'INTAKE',
    title: 'ClauseLens',
    description: 'Smooth scroll and ScrollTrigger synchronization test canvas.',
    accent: 'text-violet border-violet/30 bg-violet/5',
  },
  {
    index: '02',
    label: 'ANALYSIS',
    title: 'Structural Review',
    description: 'Architectural 1px hairline column layout over studio grain.',
    accent: 'text-amber border-amber/30 bg-amber/5',
  },
  {
    index: '03',
    label: 'VERIFICATION',
    title: 'Resolution Check',
    description: 'Deterministic GSAP ticker driving Lenis frame updates.',
    accent: 'text-emerald border-emerald/30 bg-emerald/5',
  },
  {
    index: '04',
    label: 'SUMMARY',
    title: 'End of Scroll Surface',
    description: 'Scrollable test region complete.',
    accent: 'text-muted border-border bg-surface',
  },
]

function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const audit = useMemo(
    () => analyzeContract(SAMPLE_CONTRACTS[0].name, SAMPLE_CONTRACTS[0].text),
    [],
  )

  useEffect(() => {
    const scroll = initScroll()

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
    }
  }, [])

  return (
    <div ref={containerRef} className="relative min-h-screen bg-background text-ink">
      <StudioGrid />
      <PrismCanvas audit={audit} />
      <StudioCursor />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-20 h-0.5 bg-border/60">
        <div
          ref={progressRef}
          className="h-full origin-left scale-x-0 bg-violet"
        />
      </div>

      <main className="relative z-10 mx-auto max-w-7xl px-6">
        {TEST_SECTIONS.map((section) => (
          <section
            key={section.index}
            className="flex min-h-[85vh] flex-col justify-center border-b border-border/65 py-24 last:border-b-0"
          >
            <div
              data-cursor="active"
              className="max-w-xl rounded-xl border border-border bg-surface p-8 shadow-xs"
            >
              <div className="mb-4 flex items-center gap-3">
                <span className="font-mono text-xs text-muted">
                  {section.index}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tracking-wider ${section.accent}`}
                >
                  {section.label}
                </span>
              </div>
              <h2 className="text-2xl font-semibold tracking-tight text-ink">
                {section.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {section.description}
              </p>
            </div>
          </section>
        ))}
      </main>
    </div>
  )
}

export default App

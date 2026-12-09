import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ClauseWalkthrough } from './components/ClauseWalkthrough'
import { ContractModal } from './components/ContractModal'
import { ExportBar } from './components/ExportBar'
import { KineticHero } from './components/KineticHero'
import { NegotiationDrawer } from './components/NegotiationDrawer'
import { PrismCanvas } from './components/PrismCanvas'
import { StudioCursor } from './components/StudioCursor'
import { StudioGrid } from './components/StudioGrid'
import { StudioHeader } from './components/StudioHeader'
import { TelemetryRail } from './components/TelemetryRail'
import { SAMPLE_CONTRACTS } from './data/sampleContracts'
import {
  analyzeContract,
  loadActiveContractState,
  resetContractEdits,
  saveActiveContractState,
  saveCustomEdit,
} from './lib/auditEngine'
import { initScroll, type ScrollController } from './lib/scroll'
import { parseShareFromHash } from './lib/shareState'
import type { ContractPreset } from './types/clause'

interface ActiveContract {
  id: string
  title: string
  text: string
}

function getInitialContract(): ActiveContract {
  const persisted = loadActiveContractState()
  if (persisted && persisted.rawText.trim().length > 0) {
    return {
      id: persisted.activeId,
      title: persisted.title,
      text: persisted.rawText,
    }
  }
  const fallback = SAMPLE_CONTRACTS[0]
  return {
    id: fallback.id,
    title: fallback.name,
    text: fallback.text,
  }
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const clausesSectionRef = useRef<HTMLDivElement>(null)
  const scrollControllerRef = useRef<ScrollController | null>(null)

  const [activeContract, setActiveContract] =
    useState<ActiveContract>(getInitialContract)
  const [activeClauseId, setActiveClauseId] = useState<string | null>(null)
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([])
  const [isStudioOpen, setIsStudioOpen] = useState(false)
  const [isNegotiationOpen, setIsNegotiationOpen] = useState(false)
  const [scanPulseCount, setScanPulseCount] = useState(0)

  const audit = useMemo(
    () => analyzeContract(activeContract.title, activeContract.text),
    [activeContract.title, activeContract.text],
  )

  useEffect(() => {
    let active = true
    const hash = window.location.hash
    if (hash) {
      void parseShareFromHash(hash, SAMPLE_CONTRACTS).then((resolved) => {
        if (!active || !resolved) {
          return
        }
        setActiveContract(resolved)
        saveActiveContractState({
          activeId: resolved.id,
          title: resolved.title,
          rawText: resolved.text,
        })
        setScanPulseCount((count) => count + 1)
      })
    }
    return () => {
      active = false
    }
  }, [])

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

  const scrollToTop = useCallback(() => {
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (scrollControllerRef.current) {
      scrollControllerRef.current.lenis.scrollTo(0, {
        immediate: reducedMotion,
      })
      return
    }
    window.scrollTo({ top: 0, behavior: reducedMotion ? 'auto' : 'smooth' })
  }, [])

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      const preset =
        SAMPLE_CONTRACTS.find((item) => item.id === presetId) ??
        SAMPLE_CONTRACTS[0]
      setActiveClauseId(null)
      setBookmarkedIds([])
      setActiveContract({
        id: preset.id,
        title: preset.name,
        text: preset.text,
      })
      saveActiveContractState({
        activeId: preset.id,
        title: preset.name,
        rawText: preset.text,
      })
      setScanPulseCount((count) => count + 1)
      scrollToTop()
    },
    [scrollToTop],
  )

  const handleApplyContract = useCallback(
    (title: string, rawText: string) => {
      const nextId = 'custom'
      setActiveClauseId(null)
      setBookmarkedIds([])
      setActiveContract({
        id: nextId,
        title,
        text: rawText,
      })
      saveCustomEdit(nextId, rawText, title)
      setScanPulseCount((count) => count + 1)
      scrollToTop()
    },
    [scrollToTop],
  )

  const handleResetToPreset = useCallback((preset: ContractPreset) => {
    resetContractEdits(preset.id)
  }, [])

  const handleExplore = useCallback(() => {
    if (!clausesSectionRef.current) {
      return
    }
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (scrollControllerRef.current) {
      scrollControllerRef.current.lenis.scrollTo(clausesSectionRef.current, {
        offset: -72,
        immediate: reducedMotion,
      })
      return
    }
    clausesSectionRef.current.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [])

  const handleSelectClause = useCallback((clauseId: string) => {
    setActiveClauseId(clauseId)
    const target = document.querySelector<HTMLElement>(
      `[data-clause-id="${clauseId}"]`,
    )
    if (!target) {
      return
    }
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (scrollControllerRef.current) {
      const rect = target.getBoundingClientRect()
      const targetTop =
        window.scrollY + rect.top - (window.innerHeight - rect.height) / 2
      scrollControllerRef.current.lenis.scrollTo(Math.max(0, targetTop), {
        immediate: reducedMotion,
      })
      return
    }
    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'center',
    })
  }, [])

  const handleToggleBookmark = useCallback((clauseId: string) => {
    setBookmarkedIds((prev) =>
      prev.includes(clauseId)
        ? prev.filter((id) => id !== clauseId)
        : [...prev, clauseId],
    )
  }, [])

  return (
    <div
      ref={containerRef}
      className="relative min-h-screen bg-background text-ink print:bg-white"
    >
      <StudioGrid />
      <PrismCanvas
        audit={audit}
        activeClauseId={activeClauseId}
        pulseKey={`${audit.id}-${scanPulseCount}`}
      />
      <StudioCursor />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 bg-border/60 print:hidden">
        <div
          ref={progressRef}
          className="h-full origin-left scale-x-0 bg-violet"
        />
      </div>

      <StudioHeader
        audit={audit}
        presets={SAMPLE_CONTRACTS}
        activePresetId={activeContract.id}
        onSelectPreset={handleSelectPreset}
        onOpenStudio={() => setIsStudioOpen(true)}
        onOpenNegotiation={() => setIsNegotiationOpen(true)}
        negotiationCount={
          bookmarkedIds.length > 0
            ? bookmarkedIds.length
            : audit.counts.high + audit.counts.medium
        }
      />

      <TelemetryRail
        clauses={audit.clauses}
        activeClauseId={activeClauseId}
        onSelectClause={handleSelectClause}
      />

      <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 print:px-0">
        <KineticHero audit={audit} onExplore={handleExplore} />

        <div ref={clausesSectionRef}>
          <ClauseWalkthrough
            audit={audit}
            activeClauseId={activeClauseId}
            bookmarkedIds={bookmarkedIds}
            onActiveClauseChange={setActiveClauseId}
            onToggleBookmark={handleToggleBookmark}
          />
        </div>

        <ExportBar
          audit={audit}
          contractId={activeContract.id}
          rawText={activeContract.text}
          presets={SAMPLE_CONTRACTS}
          bookmarkedIds={bookmarkedIds}
          onOpenStudio={() => setIsStudioOpen(true)}
          onOpenNegotiation={() => setIsNegotiationOpen(true)}
        />
      </main>

      <ContractModal
        isOpen={isStudioOpen}
        initialTitle={activeContract.title}
        initialText={activeContract.text}
        presets={SAMPLE_CONTRACTS}
        onClose={() => setIsStudioOpen(false)}
        onApplyContract={handleApplyContract}
        onResetToPreset={handleResetToPreset}
      />

      <NegotiationDrawer
        isOpen={isNegotiationOpen}
        audit={audit}
        bookmarkedIds={bookmarkedIds}
        onToggleBookmark={handleToggleBookmark}
        onClose={() => setIsNegotiationOpen(false)}
        onJumpToClause={handleSelectClause}
      />
    </div>
  )
}

export default App

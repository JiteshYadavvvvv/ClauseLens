import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { ClauseWalkthrough } from './components/ClauseWalkthrough'
import { ContractModal } from './components/ContractModal'
import { ExportBar } from './components/ExportBar'
import { GeminiKeyModal } from './components/GeminiKeyModal'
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
  type FullContractAudit,
  loadActiveContractState,
  resetContractEdits,
  saveActiveContractState,
  saveCustomEdit,
} from './lib/auditEngine'
import {
  analyzeClauseWithGemini,
  analyzeContractWithGemini,
  clearGeminiConfig,
  type GeminiConfig,
  loadGeminiConfig,
  saveGeminiConfig,
} from './lib/geminiAnalyzer'
import { initScroll, type ScrollController } from './lib/scroll'
import { parseShareFromHash } from './lib/shareState'
import type { ContractPreset } from './types/clause'

interface ActiveContract {
  id: string
  title: string
  text: string
}

interface GeminiOverrideState {
  baseAuditId: string
  audit: FullContractAudit
  aiClauseIds: string[]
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
  const abortControllerRef = useRef<AbortController | null>(null)

  const [activeContract, setActiveContract] =
    useState<ActiveContract>(getInitialContract)
  const [activeClauseId, setActiveClauseId] = useState<string | null>(null)
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>([])
  const [isStudioOpen, setIsStudioOpen] = useState(false)
  const [isNegotiationOpen, setIsNegotiationOpen] = useState(false)
  const [isGeminiModalOpen, setIsGeminiModalOpen] = useState(false)
  const [scanPulseCount, setScanPulseCount] = useState(0)

  const [geminiConfig, setGeminiConfig] =
    useState<GeminiConfig>(loadGeminiConfig)
  const [geminiOverride, setGeminiOverride] =
    useState<GeminiOverrideState | null>(null)
  const [isAiAnalyzing, setIsAiAnalyzing] = useState(false)
  const [aiLoadingClauseId, setAiLoadingClauseId] = useState<string | null>(
    null,
  )
  const [aiError, setAiError] = useState<string | null>(null)

  const baseAudit = useMemo(
    () => analyzeContract(activeContract.title, activeContract.text),
    [activeContract.title, activeContract.text],
  )

  const audit = useMemo(() => {
    if (geminiOverride && geminiOverride.baseAuditId === baseAudit.id) {
      return geminiOverride.audit
    }
    return baseAudit
  }, [baseAudit, geminiOverride])

  const aiClauseIds = useMemo(() => {
    if (geminiOverride && geminiOverride.baseAuditId === baseAudit.id) {
      return geminiOverride.aiClauseIds
    }
    return []
  }, [baseAudit.id, geminiOverride])

  const runFullGeminiAnalysis = useCallback(
    async (targetAudit: FullContractAudit, apiKey: string) => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
      const controller = new AbortController()
      abortControllerRef.current = controller
      setIsAiAnalyzing(true)
      setAiError(null)

      const outcome = await analyzeContractWithGemini(
        targetAudit,
        apiKey,
        controller.signal,
      )

      if (controller.signal.aborted) {
        return
      }

      setIsAiAnalyzing(false)

      if (outcome.source === 'gemini') {
        setGeminiOverride({
          baseAuditId: targetAudit.id,
          audit: outcome.audit,
          aiClauseIds: outcome.aiClauseIds,
        })
        setScanPulseCount((count) => count + 1)
        return
      }

      if (outcome.error) {
        setAiError(outcome.error)
      }
    },
    [],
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
      if (abortControllerRef.current) {
        abortControllerRef.current.abort()
      }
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
      setGeminiOverride(null)
      setAiError(null)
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

      if (geminiConfig.enabled && geminiConfig.apiKey) {
        const nextBase = analyzeContract(preset.name, preset.text)
        void runFullGeminiAnalysis(nextBase, geminiConfig.apiKey)
      }
    },
    [geminiConfig.apiKey, geminiConfig.enabled, runFullGeminiAnalysis, scrollToTop],
  )

  const handleApplyContract = useCallback(
    (title: string, rawText: string) => {
      const nextId = 'custom'
      setActiveClauseId(null)
      setBookmarkedIds([])
      setGeminiOverride(null)
      setAiError(null)
      setActiveContract({
        id: nextId,
        title,
        text: rawText,
      })
      saveCustomEdit(nextId, rawText, title)
      setScanPulseCount((count) => count + 1)
      scrollToTop()

      if (geminiConfig.enabled && geminiConfig.apiKey) {
        const nextBase = analyzeContract(title, rawText)
        void runFullGeminiAnalysis(nextBase, geminiConfig.apiKey)
      }
    },
    [geminiConfig.apiKey, geminiConfig.enabled, runFullGeminiAnalysis, scrollToTop],
  )

  const handleResetToPreset = useCallback((preset: ContractPreset) => {
    resetContractEdits(preset.id)
  }, [])

  const handleSaveGeminiConfig = useCallback(
    (nextConfig: GeminiConfig, triggerDeepScan: boolean) => {
      const saved = saveGeminiConfig(nextConfig)
      setGeminiConfig(saved)
      setAiError(null)

      if (!saved.enabled || !saved.apiKey) {
        if (abortControllerRef.current) {
          abortControllerRef.current.abort()
        }
        setIsAiAnalyzing(false)
        setGeminiOverride(null)
        setScanPulseCount((count) => count + 1)
        return
      }

      if (triggerDeepScan) {
        void runFullGeminiAnalysis(baseAudit, saved.apiKey)
      }
    },
    [baseAudit, runFullGeminiAnalysis],
  )

  const handleClearGeminiKey = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort()
    }
    setGeminiConfig(clearGeminiConfig())
    setGeminiOverride(null)
    setIsAiAnalyzing(false)
    setAiLoadingClauseId(null)
    setAiError(null)
    setScanPulseCount((count) => count + 1)
  }, [])

  const handleAnalyzeClauseWithAi = useCallback(
    async (clauseId: string) => {
      if (!geminiConfig.enabled || !geminiConfig.apiKey) {
        setIsGeminiModalOpen(true)
        return
      }

      setAiLoadingClauseId(clauseId)
      setAiError(null)

      const outcome = await analyzeClauseWithGemini(
        audit,
        clauseId,
        geminiConfig.apiKey,
      )

      setAiLoadingClauseId(null)

      if (outcome.source === 'gemini') {
        const mergedIds = Array.from(
          new Set([...aiClauseIds, ...outcome.aiClauseIds]),
        )
        setGeminiOverride({
          baseAuditId: baseAudit.id,
          audit: outcome.audit,
          aiClauseIds: mergedIds,
        })
        setScanPulseCount((count) => count + 1)
        return
      }

      if (outcome.error) {
        setAiError(outcome.error)
      }
    },
    [aiClauseIds, audit, baseAudit.id, geminiConfig.apiKey, geminiConfig.enabled],
  )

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
        onOpenGemini={() => setIsGeminiModalOpen(true)}
        geminiActive={geminiConfig.enabled && Boolean(geminiConfig.apiKey)}
        geminiAnalyzing={isAiAnalyzing}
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
            aiClauseIds={aiClauseIds}
            aiLoadingClauseId={aiLoadingClauseId}
            onActiveClauseChange={setActiveClauseId}
            onToggleBookmark={handleToggleBookmark}
            onAnalyzeClauseWithAi={handleAnalyzeClauseWithAi}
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

      <GeminiKeyModal
        isOpen={isGeminiModalOpen}
        config={geminiConfig}
        isAnalyzing={isAiAnalyzing}
        lastError={aiError}
        onClose={() => setIsGeminiModalOpen(false)}
        onSaveConfig={handleSaveGeminiConfig}
        onClearKey={handleClearGeminiKey}
      />
    </div>
  )
}

export default App

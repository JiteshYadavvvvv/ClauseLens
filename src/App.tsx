import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { MessageSquareHeart, Plus } from 'lucide-react'
import { ClauseWalkthrough } from './components/ClauseWalkthrough'
import { ContractModal } from './components/ContractModal'
import { ExportBar } from './components/ExportBar'
import { FosterExportBar } from './components/FosterExportBar'
import { FosterHero } from './components/FosterHero'
import { FosterTimeline } from './components/FosterTimeline'
import { GeminiKeyModal } from './components/GeminiKeyModal'
import { KineticHero } from './components/KineticHero'
import { MentorDrawer } from './components/MentorDrawer'
import { NegotiationDrawer } from './components/NegotiationDrawer'
import { PlaybookModal } from './components/PlaybookModal'
import { PrismCanvas } from './components/PrismCanvas'
import { StudioCursor } from './components/StudioCursor'
import { StudioGrid } from './components/StudioGrid'
import { StudioHeader } from './components/StudioHeader'
import { TelemetryRail } from './components/TelemetryRail'
import { FOSTER_PLAYBOOKS, FOSTER_STAGES } from './data/fosterPlaybooks'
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
  advanceStage,
  evaluateFosterPlaybook,
  hydrateFosterPlaybooks,
  saveFosterState,
  setPlaybookStage,
  toggleBlocker,
  toggleCheckIn,
  toggleMilestone,
} from './lib/fosterEngine'
import {
  loadCustomFosterTracks,
  parseFosterShareFromHash,
  saveCustomFosterTracks,
} from './lib/fosterShare'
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
import type { FosterPlaybook, FosterStage } from './types/foster'

type WorkspaceMode = 'foster' | 'clause'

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

function getInitialMode(): WorkspaceMode {
  if (typeof window === 'undefined') {
    return 'foster'
  }
  const hash = window.location.hash
  if (
    hash.startsWith('#c=') ||
    hash.startsWith('#p=') ||
    hash.startsWith('#u=')
  ) {
    return 'clause'
  }
  return 'foster'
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

function getInitialFosterState(): {
  activePlaybookId: string
  playbooks: FosterPlaybook[]
} {
  const hydrated = hydrateFosterPlaybooks()
  const customTracks = loadCustomFosterTracks()
  const combined = [...hydrated.playbooks]

  for (const track of customTracks) {
    const idx = combined.findIndex((item) => item.id === track.id)
    if (idx === -1) {
      combined.push(track)
    } else {
      combined[idx] = track
    }
  }

  return {
    activePlaybookId: hydrated.activePlaybookId,
    playbooks: combined,
  }
}

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  const tag = target.tagName
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  )
}

function App() {
  const containerRef = useRef<HTMLDivElement>(null)
  const progressRef = useRef<HTMLDivElement>(null)
  const clausesSectionRef = useRef<HTMLDivElement>(null)
  const fosterTimelineRef = useRef<HTMLDivElement>(null)
  const scrollControllerRef = useRef<ScrollController | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const [workspaceMode, setWorkspaceMode] =
    useState<WorkspaceMode>(getInitialMode)

  const initialFoster = useMemo(() => getInitialFosterState(), [])
  const [fosterPlaybooks, setFosterPlaybooks] = useState<FosterPlaybook[]>(
    initialFoster.playbooks,
  )
  const [activePlaybookId, setActivePlaybookId] = useState<string>(
    initialFoster.activePlaybookId,
  )
  const [focusedFosterStage, setFocusedFosterStage] = useState<FosterStage>(
    () => {
      const active =
        initialFoster.playbooks.find(
          (item) => item.id === initialFoster.activePlaybookId,
        ) ?? initialFoster.playbooks[0]
      return active.currentStage
    },
  )
  const [isMentorOpen, setIsMentorOpen] = useState(false)
  const [isPlaybookModalOpen, setIsPlaybookModalOpen] = useState(false)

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

  const activePlaybook = useMemo(
    () =>
      fosterPlaybooks.find((item) => item.id === activePlaybookId) ??
      fosterPlaybooks[0],
    [activePlaybookId, fosterPlaybooks],
  )

  const fosterMetrics = useMemo(
    () => evaluateFosterPlaybook(activePlaybook),
    [activePlaybook],
  )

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

  const persistPlaybooksState = useCallback(
    (nextActiveId: string, nextPlaybooks: FosterPlaybook[]) => {
      const builtinIds = new Set(FOSTER_PLAYBOOKS.map((item) => item.id))
      const builtinList = nextPlaybooks.filter((item) => builtinIds.has(item.id))
      const customList = nextPlaybooks.filter((item) => !builtinIds.has(item.id))
      saveFosterState(nextActiveId, builtinList)
      saveCustomFosterTracks(customList)
    },
    [],
  )

  const updateActivePlaybook = useCallback(
    (updater: (playbook: FosterPlaybook) => FosterPlaybook) => {
      setFosterPlaybooks((prev) => {
        const next = prev.map((item) =>
          item.id === activePlaybook.id ? updater(item) : item,
        )
        persistPlaybooksState(activePlaybook.id, next)
        return next
      })
    },
    [activePlaybook.id, persistPlaybooksState],
  )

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
    if (!hash) {
      return
    }

    if (hash.startsWith('#f=') || hash.startsWith('#fu=')) {
      void parseFosterShareFromHash(hash).then((resolved) => {
        if (!active || !resolved) {
          return
        }
        setWorkspaceMode('foster')
        setFosterPlaybooks((prev) => {
          const exists = prev.some((item) => item.id === resolved.id)
          const next = exists
            ? prev.map((item) => (item.id === resolved.id ? resolved : item))
            : [...prev, resolved]
          persistPlaybooksState(resolved.id, next)
          return next
        })
        setActivePlaybookId(resolved.id)
        setFocusedFosterStage(resolved.currentStage)
      })
    } else {
      void parseShareFromHash(hash, SAMPLE_CONTRACTS).then((resolved) => {
        if (!active || !resolved) {
          return
        }
        setWorkspaceMode('clause')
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
  }, [persistPlaybooksState])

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
  }, [workspaceMode])

  const scrollToTimeline = useCallback(() => {
    if (!fosterTimelineRef.current) {
      return
    }
    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches
    if (scrollControllerRef.current) {
      scrollControllerRef.current.lenis.scrollTo(fosterTimelineRef.current, {
        offset: -72,
        immediate: reducedMotion,
      })
      return
    }
    fosterTimelineRef.current.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }, [])

  useEffect(() => {
    if (workspaceMode !== 'foster') {
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isMentorOpen ||
        isPlaybookModalOpen ||
        isEditableElement(event.target)
      ) {
        return
      }

      if (
        event.key === '1' ||
        event.key === '2' ||
        event.key === '3' ||
        event.key === '4'
      ) {
        event.preventDefault()
        const stage = FOSTER_STAGES[Number(event.key) - 1]
        setFocusedFosterStage(stage)
        scrollToTimeline()
        return
      }

      if (event.key.toLowerCase() === 'n') {
        event.preventDefault()
        setIsPlaybookModalOpen(true)
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isMentorOpen, isPlaybookModalOpen, scrollToTimeline, workspaceMode])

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

  const handleSelectPlaybook = useCallback(
    (playbookId: string) => {
      const target =
        fosterPlaybooks.find((item) => item.id === playbookId) ??
        fosterPlaybooks[0]
      setActivePlaybookId(target.id)
      setFocusedFosterStage(target.currentStage)
      persistPlaybooksState(target.id, fosterPlaybooks)
    },
    [fosterPlaybooks, persistPlaybooksState],
  )

  const handleSavePlaybook = useCallback(
    (savedPlaybook: FosterPlaybook, mode: 'create' | 'update') => {
      setFosterPlaybooks((prev) => {
        const next =
          mode === 'create'
            ? [...prev, savedPlaybook]
            : prev.map((item) =>
                item.id === savedPlaybook.id ? savedPlaybook : item,
              )
        persistPlaybooksState(savedPlaybook.id, next)
        return next
      })
      setActivePlaybookId(savedPlaybook.id)
      setFocusedFosterStage(savedPlaybook.currentStage)
    },
    [persistPlaybooksState],
  )

  const handleToggleMilestone = useCallback(
    (milestoneId: string) => {
      updateActivePlaybook((pb) => toggleMilestone(pb, milestoneId))
    },
    [updateActivePlaybook],
  )

  const handleToggleBlocker = useCallback(
    (blockerId: string) => {
      updateActivePlaybook((pb) => toggleBlocker(pb, blockerId))
    },
    [updateActivePlaybook],
  )

  const handleToggleCheckIn = useCallback(
    (checkInId: string) => {
      updateActivePlaybook((pb) => toggleCheckIn(pb, checkInId))
    },
    [updateActivePlaybook],
  )

  const handleSelectFosterStage = useCallback((stage: FosterStage) => {
    setFocusedFosterStage(stage)
    updateActivePlaybook((pb) => setPlaybookStage(pb, stage))
  }, [updateActivePlaybook])

  const handleAdvanceFosterStage = useCallback(() => {
    updateActivePlaybook((pb) => {
      const advanced = advanceStage(pb)
      setFocusedFosterStage(advanced.currentStage)
      return advanced
    })
  }, [updateActivePlaybook])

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

  const handleExploreClauses = useCallback(() => {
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
      <StudioCursor />

      <div className="pointer-events-none fixed inset-x-0 top-0 z-40 h-0.5 bg-border/60 print:hidden">
        <div
          ref={progressRef}
          className="h-full origin-left scale-x-0 bg-violet"
        />
      </div>

      {workspaceMode === 'foster' ? (
        <>
          <header className="fixed inset-x-0 top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 border-x border-border/65 px-3.5 py-2.5 sm:gap-3 sm:px-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2 w-2 bg-violet" />
                  <span className="font-sans text-xs font-bold tracking-[0.14em] text-ink uppercase">
                    FosterLens
                  </span>
                </div>

                <button
                  type="button"
                  data-cursor="active"
                  onClick={() => setWorkspaceMode('clause')}
                  className="touch-manipulation border border-border bg-surface px-2 py-0.5 font-mono text-[10px] tracking-wider text-muted uppercase transition-colors hover:border-violet hover:text-violet"
                >
                  Clause Audit
                </button>
              </div>

              <nav
                aria-label="Foster stages"
                className="order-3 flex w-full overflow-x-auto border border-border bg-surface sm:order-2 sm:w-auto"
              >
                {FOSTER_STAGES.map((stage, index) => {
                  const isActive = stage === focusedFosterStage
                  return (
                    <button
                      key={stage}
                      type="button"
                      data-cursor="active"
                      onClick={() => {
                        setFocusedFosterStage(stage)
                        scrollToTimeline()
                      }}
                      className={`flex-1 shrink-0 touch-manipulation border-r border-border px-2.5 py-1.5 font-mono text-[10px] tracking-wider uppercase transition-colors last:border-r-0 sm:flex-none sm:px-3 sm:text-[11px] ${
                        isActive
                          ? 'bg-ink text-white'
                          : 'bg-surface text-muted hover:bg-background hover:text-ink'
                      }`}
                    >
                      {index + 1} · {stage}
                    </button>
                  )
                })}
              </nav>

              <div className="order-2 flex items-center gap-2 sm:order-3">
                <button
                  type="button"
                  data-cursor="active"
                  onClick={() => setIsPlaybookModalOpen(true)}
                  className="inline-flex min-h-[32px] touch-manipulation items-center gap-1 border border-ink bg-surface px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-ink uppercase transition-colors hover:border-violet hover:bg-violet hover:text-white sm:text-[11px]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Track (N)</span>
                </button>

                <button
                  type="button"
                  data-cursor="active"
                  onClick={() => setIsMentorOpen(true)}
                  className="inline-flex min-h-[32px] touch-manipulation items-center gap-1 border border-border bg-surface px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-ink uppercase transition-colors hover:border-violet hover:text-violet sm:text-[11px]"
                >
                  <MessageSquareHeart className="h-3.5 w-3.5 text-violet" />
                  <span className="hidden sm:inline">Mentor Kit</span>
                </button>

                <div className="flex items-center gap-2 border border-violet/35 bg-violet/10 px-2.5 py-1 font-mono text-[10px] font-semibold tabular-nums text-violet sm:text-[11px]">
                  <span>{String(fosterMetrics.momentumScore).padStart(2, '0')}/100</span>
                </div>
              </div>
            </div>
          </header>

          <main className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 print:px-0">
            <FosterHero
              playbook={activePlaybook}
              playbooks={fosterPlaybooks}
              metrics={fosterMetrics}
              activeStage={focusedFosterStage}
              onSelectPlaybook={handleSelectPlaybook}
              onSelectStage={handleSelectFosterStage}
              onExploreTimeline={scrollToTimeline}
            />

            <div ref={fosterTimelineRef}>
              <FosterTimeline
                playbook={activePlaybook}
                metrics={fosterMetrics}
                activeStage={focusedFosterStage}
                onSelectStage={handleSelectFosterStage}
                onToggleMilestone={handleToggleMilestone}
                onToggleBlocker={handleToggleBlocker}
                onToggleCheckIn={handleToggleCheckIn}
                onAdvanceStage={handleAdvanceFosterStage}
              />
            </div>

            <FosterExportBar
              playbook={activePlaybook}
              metrics={fosterMetrics}
              onOpenMentor={() => setIsMentorOpen(true)}
              onOpenPlaybookModal={() => setIsPlaybookModalOpen(true)}
            />
          </main>

          <MentorDrawer
            isOpen={isMentorOpen}
            playbook={activePlaybook}
            metrics={fosterMetrics}
            onClose={() => setIsMentorOpen(false)}
            onToggleCheckIn={handleToggleCheckIn}
            onToggleBlocker={handleToggleBlocker}
          />

          <PlaybookModal
            isOpen={isPlaybookModalOpen}
            playbook={activePlaybook}
            onClose={() => setIsPlaybookModalOpen(false)}
            onSavePlaybook={handleSavePlaybook}
          />
        </>
      ) : (
        <>
          <PrismCanvas
            audit={audit}
            activeClauseId={activeClauseId}
            pulseKey={`${audit.id}-${scanPulseCount}`}
          />

          <StudioHeader
            audit={audit}
            presets={SAMPLE_CONTRACTS}
            activePresetId={activeContract.id}
            onSelectPreset={handleSelectPreset}
            onOpenStudio={() => setIsStudioOpen(true)}
            onOpenNegotiation={() => setIsNegotiationOpen(true)}
            onOpenGemini={() => setIsGeminiModalOpen(true)}
            onSwitchToFoster={() => setWorkspaceMode('foster')}
            geminiActive={
              geminiConfig.enabled && Boolean(geminiConfig.apiKey)
            }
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
            <KineticHero audit={audit} onExplore={handleExploreClauses} />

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
        </>
      )}
    </div>
  )
}

export default App

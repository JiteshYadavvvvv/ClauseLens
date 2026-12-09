import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  CalendarClock,
  CheckCircle2,
  FolderPlus,
  ListChecks,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { FOSTER_STAGES } from '../data/fosterPlaybooks'
import type {
  FosterPlaybook,
  FosterStage,
  MentorCheckInWindow,
  MilestoneItem,
} from '../types/foster'

export interface PlaybookModalProps {
  isOpen: boolean
  playbook: FosterPlaybook
  onClose: () => void
  onSavePlaybook: (playbook: FosterPlaybook, mode: 'create' | 'update') => void
}

function createBlankTrackDraft(): FosterPlaybook {
  const stamp = Date.now().toString(36)
  return {
    id: `custom-track-${stamp}`,
    name: 'New Contributor Track',
    category: 'Open Source',
    repoSlug: 'org/repository',
    summary:
      'Structured onboarding path guiding contributors from local environment setup to core project stewardship.',
    currentStage: 'Discovery',
    milestones: [
      {
        id: `m-${stamp}-1`,
        stage: 'Discovery',
        title: 'Run Local Build & Test Suite',
        description:
          'Verify local development environment, test runner, and linting workflow.',
        weight: 15,
        estimatedHours: 2,
        completed: false,
      },
      {
        id: `m-${stamp}-2`,
        stage: 'First PR',
        title: 'Ship Scoped Good-First-Issue PR',
        description:
          'Submit a tested pull request addressing an introductory issue.',
        weight: 25,
        estimatedHours: 4,
        completed: false,
      },
    ],
    blockers: [],
    checkIns: [
      {
        id: `c-${stamp}-1`,
        stage: 'Discovery',
        title: 'Initial Architecture Pairing',
        cadence: 'Within 48h of fork',
        windowHours: 48,
        prompt:
          'Walk through codebase layout, conventions, and first issue selection.',
        completed: false,
      },
    ],
  }
}

function clonePlaybook(playbook: FosterPlaybook): FosterPlaybook {
  return {
    ...playbook,
    milestones: playbook.milestones.map((item) => ({ ...item })),
    blockers: playbook.blockers.map((item) => ({ ...item })),
    checkIns: playbook.checkIns.map((item) => ({ ...item })),
  }
}

function PlaybookModalContent({
  playbook,
  onClose,
  onSavePlaybook,
}: Omit<PlaybookModalProps, 'isOpen'>) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)

  const [mode, setMode] = useState<'update' | 'create'>('update')
  const [draft, setDraft] = useState<FosterPlaybook>(() =>
    clonePlaybook(playbook),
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
    }
  }, [animateClose])

  const handleSwitchMode = (nextMode: 'update' | 'create') => {
    setMode(nextMode)
    if (nextMode === 'create') {
      setDraft(createBlankTrackDraft())
      return
    }
    setDraft(clonePlaybook(playbook))
  }

  const updateMilestone = (
    id: string,
    patch: Partial<MilestoneItem>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      milestones: prev.milestones.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }))
  }

  const addMilestone = () => {
    const id = `${draft.id}-m-${Date.now().toString(36)}`
    const nextItem: MilestoneItem = {
      id,
      stage: draft.currentStage,
      title: 'New Contributor Milestone',
      description: 'Define clear acceptance criteria and review expectations.',
      weight: 15,
      estimatedHours: 3,
      completed: false,
    }
    setDraft((prev) => ({
      ...prev,
      milestones: [...prev.milestones, nextItem],
    }))
  }

  const removeMilestone = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      milestones: prev.milestones.filter((item) => item.id !== id),
    }))
  }

  const updateCheckIn = (
    id: string,
    patch: Partial<MentorCheckInWindow>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      checkIns: prev.checkIns.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }))
  }

  const addCheckIn = () => {
    const id = `${draft.id}-c-${Date.now().toString(36)}`
    const nextCheckIn: MentorCheckInWindow = {
      id,
      stage: draft.currentStage,
      title: 'Async Mentor Sync',
      cadence: 'Weekly (7 days)',
      windowHours: 168,
      prompt: 'Review PR progress, unblock questions, and align on next milestone.',
      completed: false,
    }
    setDraft((prev) => ({
      ...prev,
      checkIns: [...prev.checkIns, nextCheckIn],
    }))
  }

  const removeCheckIn = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      checkIns: prev.checkIns.filter((item) => item.id !== id),
    }))
  }

  const totalWeight = useMemo(
    () => draft.milestones.reduce((sum, item) => sum + item.weight, 0),
    [draft.milestones],
  )

  const canSave =
    draft.name.trim().length > 0 &&
    draft.repoSlug.trim().length > 0 &&
    draft.milestones.length > 0

  const handleSubmit = () => {
    if (!canSave) {
      return
    }
    onSavePlaybook(
      {
        ...draft,
        name: draft.name.trim(),
        repoSlug: draft.repoSlug.trim(),
        category: draft.category.trim() || 'Open Source',
        summary: draft.summary.trim(),
      },
      mode,
    )
    animateClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Foster playbook studio"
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
                Playbook & Milestone Studio
              </h2>
              <p className="font-mono text-[11px] text-muted">
                Create custom foster tracks or refine milestones and mentor check-ins
              </p>
            </div>
          </div>

          <button
            type="button"
            data-cursor="active"
            aria-label="Close playbook modal"
            onClick={animateClose}
            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-surface text-ink transition-colors hover:border-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/75 px-4 py-3 sm:px-6">
          <div className="flex border border-border bg-surface">
            <button
              type="button"
              data-cursor="active"
              onClick={() => handleSwitchMode('update')}
              className={`border-r border-border px-3.5 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                mode === 'update'
                  ? 'bg-ink text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              Edit Active Track
            </button>
            <button
              type="button"
              data-cursor="active"
              onClick={() => handleSwitchMode('create')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 font-mono text-[11px] uppercase transition-colors ${
                mode === 'create'
                  ? 'bg-violet text-white'
                  : 'text-muted hover:text-ink'
              }`}
            >
              <FolderPlus className="h-3.5 w-3.5" />
              <span>Create Custom Track</span>
            </button>
          </div>

          <div className="font-mono text-[11px] text-muted tabular-nums">
            {draft.milestones.length} milestones · {totalWeight} pts ·{' '}
            {draft.checkIns.length} check-ins
          </div>
        </div>

        <div data-lenis-prevent className="min-h-0 flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          <section className="grid grid-cols-1 gap-4 border border-border bg-surface p-4 sm:grid-cols-2 sm:p-5">
            <div>
              <label
                htmlFor="playbook-name"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Track Name
              </label>
              <input
                id="playbook-name"
                type="text"
                value={draft.name}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, name: event.target.value }))
                }
                className="w-full border border-border bg-background/60 px-3 py-2 font-sans text-xs font-medium text-ink outline-none focus:border-violet"
              />
            </div>

            <div>
              <label
                htmlFor="playbook-repo"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Repository Slug
              </label>
              <input
                id="playbook-repo"
                type="text"
                value={draft.repoSlug}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, repoSlug: event.target.value }))
                }
                className="w-full border border-border bg-background/60 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-violet"
              />
            </div>

            <div>
              <label
                htmlFor="playbook-category"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Category
              </label>
              <input
                id="playbook-category"
                type="text"
                value={draft.category}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, category: event.target.value }))
                }
                className="w-full border border-border bg-background/60 px-3 py-2 font-sans text-xs text-ink outline-none focus:border-violet"
              />
            </div>

            <div>
              <label
                htmlFor="playbook-stage"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Active Stage
              </label>
              <select
                id="playbook-stage"
                value={draft.currentStage}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    currentStage: event.target.value as FosterStage,
                  }))
                }
                className="w-full border border-border bg-background/60 px-3 py-2 font-mono text-xs text-ink outline-none focus:border-violet"
              >
                {FOSTER_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {stage}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="playbook-summary"
                className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                Track Summary
              </label>
              <textarea
                id="playbook-summary"
                rows={2}
                value={draft.summary}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, summary: event.target.value }))
                }
                className="w-full resize-none border border-border bg-background/60 px-3 py-2 font-sans text-xs text-ink outline-none focus:border-violet"
              />
            </div>
          </section>

          <section className="space-y-3 border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink uppercase">
                <ListChecks className="h-4 w-4 text-violet" />
                <span>Milestones ({draft.milestones.length})</span>
              </span>

              <button
                type="button"
                data-cursor="active"
                onClick={addMilestone}
                className="inline-flex items-center gap-1.5 border border-ink bg-ink px-3 py-1.5 font-mono text-[10px] font-medium text-white uppercase transition-colors hover:border-violet hover:bg-violet"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Milestone</span>
              </button>
            </div>

            <div className="space-y-3">
              {draft.milestones.map((milestone, idx) => (
                <div
                  key={milestone.id}
                  className="grid grid-cols-1 gap-3 border border-border bg-background/60 p-3.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                      Stage #{idx + 1}
                    </label>
                    <select
                      value={milestone.stage}
                      onChange={(event) =>
                        updateMilestone(milestone.id, {
                          stage: event.target.value as FosterStage,
                        })
                      }
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-violet"
                    >
                      {FOSTER_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                      Title
                    </label>
                    <input
                      type="text"
                      value={milestone.title}
                      onChange={(event) =>
                        updateMilestone(milestone.id, {
                          title: event.target.value,
                        })
                      }
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-sans text-xs font-medium text-ink outline-none focus:border-violet"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                      Weight
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={milestone.weight}
                      onChange={(event) =>
                        updateMilestone(milestone.id, {
                          weight: Math.max(1, Number(event.target.value) || 1),
                        })
                      }
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-violet"
                    />
                  </div>

                  <div className="flex items-end justify-between gap-2 sm:col-span-2">
                    <div className="flex-1">
                      <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                        Hours
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={milestone.estimatedHours}
                        onChange={(event) =>
                          updateMilestone(milestone.id, {
                            estimatedHours: Math.max(
                              1,
                              Number(event.target.value) || 1,
                            ),
                          })
                        }
                        className="w-full border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-violet"
                      />
                    </div>
                    <button
                      type="button"
                      data-cursor="active"
                      aria-label="Remove milestone"
                      onClick={() => removeMilestone(milestone.id)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-surface text-muted transition-colors hover:border-violet hover:text-violet"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="sm:col-span-12">
                    <input
                      type="text"
                      value={milestone.description}
                      onChange={(event) =>
                        updateMilestone(milestone.id, {
                          description: event.target.value,
                        })
                      }
                      placeholder="Milestone description"
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-sans text-xs text-muted outline-none focus:border-violet focus:text-ink"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 border border-border bg-surface p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.14em] text-ink uppercase">
                <CalendarClock className="h-4 w-4 text-amber" />
                <span>Mentor Check-In Windows ({draft.checkIns.length})</span>
              </span>

              <button
                type="button"
                data-cursor="active"
                onClick={addCheckIn}
                className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[10px] font-medium text-ink uppercase transition-colors hover:border-violet hover:text-violet"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Check-In</span>
              </button>
            </div>

            <div className="space-y-3">
              {draft.checkIns.map((checkIn) => (
                <div
                  key={checkIn.id}
                  className="grid grid-cols-1 gap-3 border border-border bg-background/60 p-3.5 sm:grid-cols-12"
                >
                  <div className="sm:col-span-3">
                    <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                      Stage
                    </label>
                    <select
                      value={checkIn.stage}
                      onChange={(event) =>
                        updateCheckIn(checkIn.id, {
                          stage: event.target.value as FosterStage,
                        })
                      }
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-mono text-[11px] text-ink outline-none focus:border-violet"
                    >
                      {FOSTER_STAGES.map((stage) => (
                        <option key={stage} value={stage}>
                          {stage}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                      Check-In Title
                    </label>
                    <input
                      type="text"
                      value={checkIn.title}
                      onChange={(event) =>
                        updateCheckIn(checkIn.id, { title: event.target.value })
                      }
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-sans text-xs font-medium text-ink outline-none focus:border-violet"
                    />
                  </div>

                  <div className="flex items-end gap-2 sm:col-span-4">
                    <div className="flex-1">
                      <label className="mb-1 block font-mono text-[9px] text-muted uppercase">
                        Cadence
                      </label>
                      <input
                        type="text"
                        value={checkIn.cadence}
                        onChange={(event) =>
                          updateCheckIn(checkIn.id, {
                            cadence: event.target.value,
                          })
                        }
                        className="w-full border border-border bg-surface px-2.5 py-1.5 font-mono text-xs text-ink outline-none focus:border-violet"
                      />
                    </div>

                    <button
                      type="button"
                      data-cursor="active"
                      aria-label="Remove check-in window"
                      onClick={() => removeCheckIn(checkIn.id)}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center border border-border bg-surface text-muted transition-colors hover:border-violet hover:text-violet"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="sm:col-span-12">
                    <input
                      type="text"
                      value={checkIn.prompt}
                      onChange={(event) =>
                        updateCheckIn(checkIn.id, { prompt: event.target.value })
                      }
                      placeholder="Mentor pairing prompt"
                      className="w-full border border-border bg-surface px-2.5 py-1.5 font-sans text-xs text-muted outline-none focus:border-violet focus:text-ink"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface/95 px-4 py-4 sm:px-6">
          <span className="font-mono text-[11px] text-muted">
            {mode === 'create'
              ? 'Creates a new custom foster track in workspace state'
              : `Updating "${draft.name}"`}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              data-cursor="active"
              onClick={animateClose}
              className="border border-border bg-surface px-4 py-2 font-mono text-xs text-muted uppercase transition-colors hover:border-ink hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              data-cursor="active"
              disabled={!canSave}
              onClick={handleSubmit}
              className="inline-flex items-center gap-2 border border-violet bg-violet px-5 py-2 font-mono text-xs font-semibold tracking-wider text-white uppercase transition-colors hover:border-ink hover:bg-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>
                {mode === 'create' ? 'Create Foster Track' : 'Save Track'}
              </span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export function PlaybookModal({ isOpen, ...rest }: PlaybookModalProps) {
  if (!isOpen) {
    return null
  }
  return <PlaybookModalContent {...rest} />
}


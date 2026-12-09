import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import gsap from 'gsap'
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock,
  Copy,
  Download,
  FileDiff,
  Mail,
  X,
} from 'lucide-react'
import type { FullContractAudit } from '../lib/auditEngine'
import type { CounterClauseDraft } from '../lib/counterGenerator'
import {
  buildNegotiationEmail,
  type NegotiationTone,
} from '../lib/emailBuilder'
import {
  copyText,
  downloadTextFile,
  slugifyFilename,
} from '../lib/shareState'
import type {
  AnalyzedClause,
  ExtractedDeadline,
  RiskLevel,
} from '../types/clause'
import { RedlineDiff } from './RedlineDiff'

export interface NegotiationDrawerProps {
  isOpen: boolean
  audit: FullContractAudit
  bookmarkedIds: string[]
  onToggleBookmark: (clauseId: string) => void
  onClose: () => void
  onJumpToClause?: (clauseId: string) => void
}

type DrawerTab = 'redline' | 'timeline' | 'email'

interface TimelineEntry {
  deadline: ExtractedDeadline
  clause: AnalyzedClause
  days: number
  isLockIn: boolean
}

const RISK_BADGE: Record<RiskLevel, string> = {
  high: 'border-violet/35 bg-violet/10 text-violet',
  medium: 'border-amber/35 bg-amber/10 text-amber',
  low: 'border-emerald/35 bg-emerald/10 text-emerald',
}

const EMAIL_TONES: NegotiationTone[] = [
  'Collaborative',
  'Firm',
  'Client-Friendly',
]

function NegotiationDrawerContent({
  audit,
  bookmarkedIds,
  onToggleBookmark,
  onClose,
  onJumpToClause,
}: Omit<NegotiationDrawerProps, 'isOpen'>) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)
  const copyTimerRef = useRef<number | null>(null)

  const [activeTab, setActiveTab] = useState<DrawerTab>('redline')
  const [tone, setTone] = useState<NegotiationTone>('Collaborative')
  const [counterpartyName, setCounterpartyName] = useState('')
  const [senderName, setSenderName] = useState('')
  const [customTitle, setCustomTitle] = useState(audit.title)
  const [selectedEmailIds, setSelectedEmailIds] = useState<string[]>(() => {
    if (bookmarkedIds.length > 0) {
      return bookmarkedIds
    }
    return audit.clauses
      .filter((clause) => clause.risk !== 'low')
      .map((clause) => clause.id)
  })
  const [feedbackKey, setFeedbackKey] = useState<string | null>(null)

  const draftsByClauseId = useMemo(() => {
    const map = new Map<string, CounterClauseDraft>()
    for (const draft of audit.counterDrafts) {
      map.set(draft.clauseId, draft)
    }
    return map
  }, [audit.counterDrafts])

  const redlineClauses = useMemo(() => {
    const bookmarkSet = new Set(bookmarkedIds)
    return audit.clauses.filter(
      (clause) =>
        clause.risk !== 'low' ||
        bookmarkSet.has(clause.id) ||
        draftsByClauseId.has(clause.id),
    )
  }, [audit.clauses, bookmarkedIds, draftsByClauseId])

  const timelineEntries = useMemo<TimelineEntry[]>(() => {
    const items: TimelineEntry[] = []
    for (const clause of audit.clauses) {
      for (const deadline of clause.deadlines) {
        if (typeof deadline.days === 'number') {
          const isLockIn =
            clause.risk === 'high' ||
            /renewal|opt-out|penalty|restriction/i.test(deadline.label)
          items.push({
            deadline,
            clause,
            days: deadline.days,
            isLockIn,
          })
        }
      }
    }
    return items.sort((a, b) => a.days - b.days)
  }, [audit.clauses])

  const selectedClauses = useMemo(() => {
    const selectedSet = new Set(selectedEmailIds)
    return audit.clauses.filter((clause) => selectedSet.has(clause.id))
  }, [audit.clauses, selectedEmailIds])

  const compiledEmail = useMemo(
    () =>
      buildNegotiationEmail({
        contractTitle: customTitle,
        counterpartyName,
        senderName,
        tone,
        clauses: selectedClauses,
        draftsByClauseId,
      }),
    [
      customTitle,
      counterpartyName,
      senderName,
      tone,
      selectedClauses,
      draftsByClauseId,
    ],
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
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current)
      }
    }
  }, [animateClose])

  const triggerFeedback = (key: string) => {
    setFeedbackKey(key)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setFeedbackKey(null)
    }, 1800)
  }

  const handleCopyEmail = async () => {
    const ok = await copyText(compiledEmail.fullText)
    if (ok) {
      triggerFeedback('email-copy')
    }
  }

  const handleDownloadEmail = (format: 'txt' | 'md') => {
    const baseName = `${slugifyFilename(customTitle)}-negotiation-email`
    if (format === 'txt') {
      downloadTextFile(
        `${baseName}.txt`,
        compiledEmail.fullText,
        'text/plain;charset=utf-8',
      )
      triggerFeedback('email-txt')
      return
    }
    downloadTextFile(
      `${baseName}.md`,
      compiledEmail.markdownText,
      'text/markdown;charset=utf-8',
    )
    triggerFeedback('email-md')
  }

  const toggleEmailClause = (clauseId: string) => {
    setSelectedEmailIds((prev) =>
      prev.includes(clauseId)
        ? prev.filter((id) => id !== clauseId)
        : [...prev, clauseId],
    )
  }

  const maxTimelineDays =
    timelineEntries.length > 0
      ? Math.max(30, timelineEntries[timelineEntries.length - 1].days)
      : 365

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Negotiation and redline drawer"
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
                Negotiation & Redline Suite
              </h2>
              <p className="font-mono text-[11px] text-muted">
                {audit.title} · {redlineClauses.length} review items ·{' '}
                {bookmarkedIds.length} bookmarked
              </p>
            </div>
          </div>

          <button
            type="button"
            data-cursor="active"
            aria-label="Close negotiation drawer"
            onClick={animateClose}
            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-surface text-ink transition-colors hover:border-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <nav
          aria-label="Negotiation workspace views"
          className="flex overflow-x-auto border-b border-border bg-background/75 px-4 sm:px-6"
        >
          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('redline')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'redline'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <FileDiff className="h-3.5 w-3.5" />
            <span>Redline Diffs ({redlineClauses.length})</span>
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('timeline')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'timeline'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>Notice Timeline ({timelineEntries.length})</span>
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('email')}
            className={`inline-flex shrink-0 items-center gap-2 border-b-2 px-3.5 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors sm:px-4 ${
              activeTab === 'email'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Negotiation Email ({selectedClauses.length})</span>
          </button>
        </nav>

        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {activeTab === 'redline' && (
            <div className="space-y-6">
              {redlineClauses.length === 0 ? (
                <div className="border border-dashed border-border bg-surface p-8 text-center font-mono text-xs text-muted">
                  No flagged traps or bookmarked clauses in this agreement.
                </div>
              ) : (
                redlineClauses.map((clause) => {
                  const draft = draftsByClauseId.get(clause.id)
                  const isBookmarked = bookmarkedIds.includes(clause.id)

                  return (
                    <article
                      key={clause.id}
                      className="border border-border bg-surface"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/60 px-4 py-2.5">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-xs font-semibold text-muted">
                            {String(clause.index).padStart(2, '0')}
                          </span>
                          <h3 className="font-sans text-sm font-semibold text-ink">
                            {clause.title}
                          </h3>
                          <span
                            className={`border px-2 py-0.5 font-mono text-[10px] uppercase ${RISK_BADGE[clause.risk]}`}
                          >
                            {clause.risk}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-cursor="active"
                            onClick={() => onToggleBookmark(clause.id)}
                            className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] tracking-wider uppercase transition-colors ${
                              isBookmarked
                                ? 'border-violet bg-violet text-white'
                                : 'border-border bg-surface text-muted hover:border-violet hover:text-violet'
                            }`}
                          >
                            <Bookmark className="h-3 w-3" />
                            <span>
                              {isBookmarked ? 'Bookmarked' : 'Bookmark'}
                            </span>
                          </button>

                          {onJumpToClause && (
                            <button
                              type="button"
                              data-cursor="active"
                              onClick={() => {
                                animateClose()
                                window.setTimeout(() => {
                                  onJumpToClause(clause.id)
                                }, 280)
                              }}
                              className="inline-flex items-center gap-1 border border-border bg-surface px-2.5 py-1 font-mono text-[10px] tracking-wider text-ink uppercase transition-colors hover:border-ink"
                            >
                              <span>Inspect</span>
                              <ArrowRight className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="p-4">
                        {draft ? (
                          <div className="space-y-3">
                            <p className="text-xs leading-relaxed text-muted">
                              {draft.politeNote}
                            </p>
                            <RedlineDiff
                              originalText={clause.text}
                              revisedText={draft.proposedLanguage}
                              risk={clause.risk}
                            />
                          </div>
                        ) : (
                          <p className="text-[13px] leading-relaxed text-ink/85">
                            {clause.text}
                          </p>
                        )}
                      </div>
                    </article>
                  )
                })
              )}
            </div>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-6">
              <div className="border border-border bg-surface p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
                    Horizontal Notice & Lock-In Spectrum (0d – {maxTimelineDays}d)
                  </span>
                  <div className="flex items-center gap-4 font-mono text-[10px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-violet" />
                      Trap / Lock-In
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="h-2 w-2 rounded-full bg-emerald" />
                      Standard Notice
                    </span>
                  </div>
                </div>

                {timelineEntries.length === 0 ? (
                  <p className="font-mono text-xs text-muted">
                    No time-bound notice windows or durations extracted.
                  </p>
                ) : (
                  <div data-lenis-prevent className="overflow-x-auto pb-2">
                    <div className="relative min-w-[760px] pt-16 pb-10">
                      <div className="absolute inset-x-4 top-20 h-px bg-border" />
                      <div className="flex items-start justify-between gap-3 px-2">
                        {timelineEntries.map((entry, idx) => {
                          const offsetPercent = Math.round(
                            (Math.log1p(entry.days) /
                              Math.log1p(maxTimelineDays)) *
                              100,
                          )
                          return (
                            <button
                              key={entry.deadline.id}
                              type="button"
                              data-cursor="active"
                              onClick={() => {
                                if (onJumpToClause) {
                                  animateClose()
                                  window.setTimeout(() => {
                                    onJumpToClause(entry.clause.id)
                                  }, 280)
                                }
                              }}
                              className="group relative flex min-w-[130px] flex-1 flex-col items-center text-center"
                            >
                              <span
                                className={`mb-2 font-mono text-xs font-semibold ${
                                  entry.isLockIn ? 'text-violet' : 'text-ink'
                                }`}
                              >
                                {entry.deadline.timeframe}
                              </span>
                              <span
                                className={`relative z-10 h-3 w-3 rounded-full border-2 border-white transition-transform group-hover:scale-125 ${
                                  entry.isLockIn
                                    ? 'bg-violet shadow-[0_0_10px_rgba(124,58,237,0.55)]'
                                    : 'bg-emerald'
                                }`}
                              />
                              <span className="mt-3 font-mono text-[10px] font-medium text-ink">
                                {entry.deadline.label}
                              </span>
                              <span className="mt-1 font-mono text-[9px] text-muted">
                                §{String(entry.clause.index).padStart(2, '0')} ·{' '}
                                {entry.days}d ({offsetPercent}%)
                              </span>
                              {idx % 2 === 1 && <span className="h-2" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {timelineEntries.map((entry) => (
                  <div
                    key={`${entry.deadline.id}-card`}
                    className="border border-border bg-surface p-4"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-semibold text-ink">
                        {entry.deadline.timeframe}
                      </span>
                      <span
                        className={`border px-2 py-0.5 font-mono text-[9px] uppercase ${
                          entry.isLockIn
                            ? 'border-violet/35 bg-violet/10 text-violet'
                            : 'border-border bg-background text-muted'
                        }`}
                      >
                        §{String(entry.clause.index).padStart(2, '0')} ·{' '}
                        {entry.deadline.label}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted">
                      {entry.deadline.consequence}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'email' && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-3 border border-border bg-surface p-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="email-contract-title"
                    className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
                  >
                    Contract Title
                  </label>
                  <input
                    id="email-contract-title"
                    type="text"
                    value={customTitle}
                    onChange={(event) => setCustomTitle(event.target.value)}
                    placeholder="Agreement title"
                    className="w-full border border-border bg-background/60 px-3 py-2 font-sans text-xs text-ink outline-none focus:border-violet"
                  />
                </div>

                <div>
                  <label
                    htmlFor="email-counterparty-name"
                    className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
                  >
                    Counterparty (Optional)
                  </label>
                  <input
                    id="email-counterparty-name"
                    type="text"
                    value={counterpartyName}
                    onChange={(event) => setCounterpartyName(event.target.value)}
                    placeholder="e.g. Alex / Legal Team"
                    className="w-full border border-border bg-background/60 px-3 py-2 font-sans text-xs text-ink outline-none focus:border-violet"
                  />
                </div>

                <div>
                  <label
                    htmlFor="email-sender-name"
                    className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
                  >
                    Your Name (Optional)
                  </label>
                  <input
                    id="email-sender-name"
                    type="text"
                    value={senderName}
                    onChange={(event) => setSenderName(event.target.value)}
                    placeholder="e.g. Jordan Rivera"
                    className="w-full border border-border bg-background/60 px-3 py-2 font-sans text-xs text-ink outline-none focus:border-violet"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                    Tone:
                  </span>
                  {EMAIL_TONES.map((option) => (
                    <button
                      key={option}
                      type="button"
                      data-cursor="active"
                      onClick={() => setTone(option)}
                      className={`border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                        tone === option
                          ? 'border-violet bg-violet text-white'
                          : 'border-border bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() =>
                      setSelectedEmailIds(
                        audit.clauses
                          .filter((c) => c.risk !== 'low')
                          .map((c) => c.id),
                      )
                    }
                    className="border border-border bg-background px-2 py-1 text-ink uppercase hover:border-violet hover:text-violet"
                  >
                    Select Flagged
                  </button>
                  {bookmarkedIds.length > 0 && (
                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() => setSelectedEmailIds(bookmarkedIds)}
                      className="border border-border bg-background px-2 py-1 text-violet uppercase hover:border-violet"
                    >
                      Bookmarked ({bookmarkedIds.length})
                    </button>
                  )}
                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() => setSelectedEmailIds([])}
                    className="border border-border bg-background px-2 py-1 text-muted uppercase hover:text-ink"
                  >
                    Clear
                  </button>
                </div>
              </div>

              <div className="border border-border bg-surface p-4">
                <div className="mb-2.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                  Included Clauses ({selectedClauses.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {redlineClauses.map((clause) => {
                    const checked = selectedEmailIds.includes(clause.id)
                    return (
                      <button
                        key={clause.id}
                        type="button"
                        data-cursor="active"
                        onClick={() => toggleEmailClause(clause.id)}
                        className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] transition-colors ${
                          checked
                            ? 'border-ink bg-ink text-white'
                            : 'border-border bg-background text-muted hover:border-ink hover:text-ink'
                        }`}
                      >
                        <span>{String(clause.index).padStart(2, '0')}</span>
                        <span>{clause.title}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="border border-border bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background/60 px-4 py-2.5">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
                    Compiled Negotiation Email
                  </span>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() => void handleCopyEmail()}
                      className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[10px] font-medium uppercase transition-colors ${
                        feedbackKey === 'email-copy'
                          ? 'border-emerald/45 bg-emerald/10 text-emerald'
                          : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                      }`}
                    >
                      {feedbackKey === 'email-copy' ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy Email</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() => handleDownloadEmail('txt')}
                      className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                        feedbackKey === 'email-txt'
                          ? 'border-emerald/45 bg-emerald/10 text-emerald'
                          : 'border-border bg-surface text-ink hover:border-violet hover:text-violet'
                      }`}
                    >
                      <Download className="h-3 w-3" />
                      <span>.TXT</span>
                    </button>

                    <button
                      type="button"
                      data-cursor="active"
                      onClick={() => handleDownloadEmail('md')}
                      className={`inline-flex items-center gap-1 border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                        feedbackKey === 'email-md'
                          ? 'border-emerald/45 bg-emerald/10 text-emerald'
                          : 'border-border bg-surface text-ink hover:border-violet hover:text-violet'
                      }`}
                    >
                      <Download className="h-3 w-3" />
                      <span>.MD</span>
                    </button>
                  </div>
                </div>

                <pre className="max-h-[380px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-ink">
                  {compiledEmail.fullText}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export function NegotiationDrawer({
  isOpen,
  ...rest
}: NegotiationDrawerProps) {
  if (!isOpen) {
    return null
  }
  return <NegotiationDrawerContent {...rest} />
}

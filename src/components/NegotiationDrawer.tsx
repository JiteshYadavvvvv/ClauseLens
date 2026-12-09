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
  FileDiff,
  Mail,
  X,
} from 'lucide-react'
import { RISK_LEXICON } from '../data/riskLexicon'
import type { FullContractAudit } from '../lib/auditEngine'
import type { CounterClauseDraft } from '../lib/counterGenerator'
import type {
  AnalyzedClause,
  ExtractedDeadline,
  RiskLevel,
  TrapMatch,
} from '../types/clause'

export interface NegotiationDrawerProps {
  isOpen: boolean
  audit: FullContractAudit
  bookmarkedIds: string[]
  onToggleBookmark: (clauseId: string) => void
  onClose: () => void
  onJumpToClause?: (clauseId: string) => void
}

type DrawerTab = 'redline' | 'timeline' | 'email'
type EmailScope = 'auto' | 'bookmarked' | 'flagged'
type EmailTone = 'collaborative' | 'concise'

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

interface RedlineSegment {
  text: string
  struck: boolean
}

function buildRedlineSegments(
  text: string,
  traps: TrapMatch[],
): RedlineSegment[] {
  if (traps.length === 0) {
    return [{ text, struck: false }]
  }

  const lower = text.toLowerCase()
  const ranges: Array<{ start: number; end: number }> = []

  for (const trap of traps) {
    if (trap.matchedText) {
      const idx = lower.indexOf(trap.matchedText.toLowerCase())
      if (idx !== -1) {
        ranges.push({ start: idx, end: idx + trap.matchedText.length })
        continue
      }
    }

    for (const rule of RISK_LEXICON) {
      if (rule.category !== trap.category) {
        continue
      }
      for (const phrase of rule.phrases) {
        const idx = lower.indexOf(phrase.toLowerCase())
        if (idx !== -1) {
          ranges.push({ start: idx, end: idx + phrase.length })
        }
      }
    }
  }

  if (ranges.length === 0) {
    return [{ text, struck: true }]
  }

  ranges.sort((a, b) => a.start - b.start || b.end - a.end)
  const merged: Array<{ start: number; end: number }> = []
  for (const r of ranges) {
    const prev = merged[merged.length - 1]
    if (!prev || r.start >= prev.end) {
      merged.push({ ...r })
    } else {
      prev.end = Math.max(prev.end, r.end)
    }
  }

  const result: RedlineSegment[] = []
  let cursor = 0
  for (const range of merged) {
    if (range.start > cursor) {
      result.push({ text: text.slice(cursor, range.start), struck: false })
    }
    result.push({ text: text.slice(range.start, range.end), struck: true })
    cursor = range.end
  }
  if (cursor < text.length) {
    result.push({ text: text.slice(cursor), struck: false })
  }

  return result
}

async function copyToClipboard(value: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(value)
      return true
    } catch {
      return fallbackCopy(value)
    }
  }
  return fallbackCopy(value)
}

function fallbackCopy(value: string): boolean {
  try {
    const area = document.createElement('textarea')
    area.value = value
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.focus()
    area.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(area)
    return ok
  } catch {
    return false
  }
}

function buildNegotiationEmail(
  title: string,
  selectedClauses: AnalyzedClause[],
  draftsByClauseId: Map<string, CounterClauseDraft>,
  tone: EmailTone,
): string {
  const subject = `Subject: Proposed Clause Revisions — ${title}`
  const opening =
    tone === 'collaborative'
      ? `Hi Team,\n\nThank you for sending over the ${title}. We're excited to move forward together. After reviewing the agreement, we’ve noted a few targeted adjustments to ensure balanced risk and clear operational terms for both sides:`
      : `Hi Team,\n\nFollowing our review of the ${title}, please find our requested redlines on ${selectedClauses.length} ${selectedClauses.length === 1 ? 'section' : 'sections'} below:`

  const blocks = selectedClauses.map((clause, idx) => {
    const draft = draftsByClauseId.get(clause.id)
    const sectionTag = `${idx + 1}. Section ${clause.index} — ${clause.title}`
    if (!draft) {
      return `${sectionTag}\n${clause.summary}`
    }
    const note =
      tone === 'collaborative'
        ? draft.politeNote
        : `Focus: ${draft.categories.join(', ')}.`
    return `${sectionTag}\n${note}\n\nProposed Language:\n"${draft.proposedLanguage}"`
  })

  const closing =
    tone === 'collaborative'
      ? `If these adjustments work on your end, we’re ready to sign promptly. Happy to jump on a quick call if helpful.\n\nBest regards,`
      : `Please let us know once these updates are incorporated so we can finalize signature.\n\nBest regards,`

  if (blocks.length === 0) {
    return `${subject}\n\n${opening}\n\n(Select or bookmark at least one clause to compile proposed revisions.)\n\n${closing}`
  }

  return `${subject}\n\n${opening}\n\n${blocks.join('\n\n---\n\n')}\n\n${closing}`
}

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
  const [emailScope, setEmailScope] = useState<EmailScope>('auto')
  const [emailTone, setEmailTone] = useState<EmailTone>('collaborative')
  const [copiedKey, setCopiedKey] = useState<string | null>(null)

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
      (clause) => clause.risk !== 'low' || bookmarkSet.has(clause.id),
    )
  }, [audit.clauses, bookmarkedIds])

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

  const emailClauses = useMemo(() => {
    const bookmarkSet = new Set(bookmarkedIds)
    const bookmarked = audit.clauses.filter((c) => bookmarkSet.has(c.id))
    const flagged = audit.clauses.filter((c) => c.risk !== 'low')

    if (emailScope === 'bookmarked') {
      return bookmarked
    }
    if (emailScope === 'flagged') {
      return flagged
    }
    return bookmarked.length > 0 ? bookmarked : flagged
  }, [audit.clauses, bookmarkedIds, emailScope])

  const compiledEmail = useMemo(
    () =>
      buildNegotiationEmail(
        audit.title,
        emailClauses,
        draftsByClauseId,
        emailTone,
      ),
    [audit.title, emailClauses, draftsByClauseId, emailTone],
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

  const handleCopy = async (key: string, value: string) => {
    const ok = await copyToClipboard(value)
    if (!ok) {
      return
    }
    setCopiedKey(key)
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current)
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedKey(null)
    }, 1800)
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
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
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
          className="flex border-b border-border bg-background/75 px-6"
        >
          <button
            type="button"
            data-cursor="active"
            onClick={() => setActiveTab('redline')}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors ${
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
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors ${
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
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 font-mono text-[11px] font-medium tracking-wider uppercase transition-colors ${
              activeTab === 'email'
                ? 'border-violet text-ink'
                : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            <Mail className="h-3.5 w-3.5" />
            <span>Negotiation Email ({emailClauses.length})</span>
          </button>
        </nav>

        <div data-lenis-prevent className="min-h-0 flex-1 overflow-y-auto p-6">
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
                  const segments = buildRedlineSegments(
                    clause.text,
                    clause.traps,
                  )

                  return (
                    <article
                      key={clause.id}
                      className="border border-border bg-surface"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/60 px-4 py-2.5">
                        <div className="flex items-center gap-2.5">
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

                      <div className="grid grid-cols-1 divide-y divide-border lg:grid-cols-2 lg:divide-x lg:divide-y-0">
                        <div className="p-4">
                          <div className="mb-2 font-mono text-[10px] tracking-[0.16em] text-violet uppercase">
                            − Original Redlined
                          </div>
                          <p className="text-[13px] leading-relaxed text-ink/80">
                            {segments.map((seg, idx) =>
                              seg.struck ? (
                                <del
                                  key={idx}
                                  className="bg-violet/10 px-1 text-violet/85 line-through decoration-violet/70"
                                >
                                  {seg.text}
                                </del>
                              ) : (
                                <span key={idx}>{seg.text}</span>
                              ),
                            )}
                          </p>
                        </div>

                        <div className="bg-emerald/[0.03] p-4">
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-mono text-[10px] tracking-[0.16em] text-emerald uppercase">
                              + Proposed Fair Rewrite
                            </span>
                            {draft && (
                              <button
                                type="button"
                                data-cursor="active"
                                onClick={() =>
                                  handleCopy(clause.id, draft.proposedLanguage)
                                }
                                className={`inline-flex items-center gap-1 border px-2 py-0.5 font-mono text-[10px] uppercase transition-colors ${
                                  copiedKey === clause.id
                                    ? 'border-emerald/45 bg-emerald/10 text-emerald'
                                    : 'border-border bg-surface text-muted hover:border-emerald hover:text-emerald'
                                }`}
                              >
                                {copiedKey === clause.id ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3 w-3" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                          <p className="text-[13px] leading-relaxed text-ink">
                            {draft
                              ? draft.proposedLanguage
                              : 'Bookmarked clause — no automatic redline required.'}
                          </p>
                        </div>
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
                  <div
                    data-lenis-prevent
                    className="overflow-x-auto pb-2"
                  >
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
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border border-border bg-surface p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                    Source:
                  </span>
                  {(
                    [
                      ['auto', `Auto (${bookmarkedIds.length > 0 ? 'Bookmarked' : 'Flagged'})`],
                      ['bookmarked', `Bookmarked (${bookmarkedIds.length})`],
                      ['flagged', `All Flagged (${audit.clauses.filter((c) => c.risk !== 'low').length})`],
                    ] as Array<[EmailScope, string]>
                  ).map(([scope, label]) => (
                    <button
                      key={scope}
                      type="button"
                      data-cursor="active"
                      onClick={() => setEmailScope(scope)}
                      className={`border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                        emailScope === scope
                          ? 'border-ink bg-ink text-white'
                          : 'border-border bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
                    Tone:
                  </span>
                  {(['collaborative', 'concise'] as EmailTone[]).map((tone) => (
                    <button
                      key={tone}
                      type="button"
                      data-cursor="active"
                      onClick={() => setEmailTone(tone)}
                      className={`border px-2.5 py-1 font-mono text-[10px] uppercase transition-colors ${
                        emailTone === tone
                          ? 'border-violet bg-violet text-white'
                          : 'border-border bg-surface text-muted hover:text-ink'
                      }`}
                    >
                      {tone}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-border bg-surface">
                <div className="flex items-center justify-between border-b border-border bg-background/60 px-4 py-2.5">
                  <span className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
                    Compiled Negotiation Draft
                  </span>
                  <button
                    type="button"
                    data-cursor="active"
                    onClick={() => handleCopy('full-email', compiledEmail)}
                    className={`inline-flex items-center gap-1.5 border px-3 py-1 font-mono text-[11px] font-medium uppercase transition-colors ${
                      copiedKey === 'full-email'
                        ? 'border-emerald/45 bg-emerald/10 text-emerald'
                        : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
                    }`}
                  >
                    {copiedKey === 'full-email' ? (
                      <>
                        <Check className="h-3.5 w-3.5" />
                        <span>Copied Email</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy Full Email</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="max-h-[420px] overflow-auto whitespace-pre-wrap p-5 font-mono text-xs leading-relaxed text-ink">
                  {compiledEmail}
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


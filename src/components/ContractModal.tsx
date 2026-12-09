import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react'
import gsap from 'gsap'
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  RotateCcw,
  ScanLine,
  Upload,
  X,
} from 'lucide-react'
import { analyzeContract } from '../lib/auditEngine'
import type { ContractPreset, RiskLevel } from '../types/clause'

export interface ContractModalProps {
  isOpen: boolean
  initialTitle: string
  initialText: string
  presets: ContractPreset[]
  onClose: () => void
  onApplyContract: (title: string, rawText: string) => void
  onResetToPreset?: (preset: ContractPreset) => void
}

const RISK_STYLES: Record<RiskLevel, string> = {
  high: 'border-violet/35 bg-violet/10 text-violet',
  medium: 'border-amber/35 bg-amber/10 text-amber',
  low: 'border-emerald/35 bg-emerald/10 text-emerald',
}

function isSupportedTextFile(file: File): boolean {
  const name = file.name.toLowerCase()
  return (
    name.endsWith('.txt') ||
    name.endsWith('.md') ||
    file.type === 'text/plain' ||
    file.type === 'text/markdown'
  )
}

function titleFromFilename(filename: string): string {
  const stripped = filename.replace(/\.(txt|md)$/i, '')
  const cleaned = stripped.replace(/[_-]+/g, ' ').trim()
  return cleaned || 'Uploaded Contract'
}

function ContractModalStudio({
  initialTitle,
  initialText,
  presets,
  onClose,
  onApplyContract,
  onResetToPreset,
}: Omit<ContractModalProps, 'isOpen'>) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const closingRef = useRef(false)

  const [title, setTitle] = useState(initialTitle)
  const [text, setText] = useState(initialText)
  const [isDragging, setIsDragging] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [loadedFilename, setLoadedFilename] = useState<string | null>(null)

  const deferredText = useDeferredValue(text)
  const deferredTitle = useDeferredValue(title)

  const liveAudit = useMemo(
    () => analyzeContract(deferredTitle, deferredText),
    [deferredTitle, deferredText],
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
      duration: 0.22,
      ease: 'power2.in',
    })
    gsap.to(panelRef.current, {
      xPercent: 100,
      duration: 0.26,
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
        { opacity: 1, duration: 0.28, ease: 'power2.out' },
      )
      gsap.fromTo(
        panelRef.current,
        { xPercent: 100 },
        { xPercent: 0, duration: 0.42, ease: 'power4.out' },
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

  const loadFile = async (file: File) => {
    if (!isSupportedTextFile(file)) {
      setFileError('Unsupported file type. Drop a .txt or .md contract file.')
      return
    }
    try {
      const content = await file.text()
      setFileError(null)
      setLoadedFilename(file.name)
      setTitle(titleFromFilename(file.name))
      setText(content)
    } catch {
      setFileError('Unable to read the selected file.')
    }
  }

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(true)
  }

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!isDragging) {
      setIsDragging(true)
    }
  }

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragging(false)
    const file = event.dataTransfer.files[0]
    if (file) {
      void loadFile(file)
    }
  }

  const handleRunScan = () => {
    if (!text.trim() || closingRef.current) {
      return
    }
    closingRef.current = true
    const cleanTitle = title.trim() || 'Custom Contract'

    const reducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches

    if (reducedMotion || !panelRef.current || !backdropRef.current) {
      onApplyContract(cleanTitle, text)
      onClose()
      return
    }

    gsap.to(backdropRef.current, {
      opacity: 0,
      duration: 0.22,
      ease: 'power2.in',
    })
    gsap.to(panelRef.current, {
      xPercent: 100,
      duration: 0.28,
      ease: 'power3.in',
      onComplete: () => {
        onApplyContract(cleanTitle, text)
        onClose()
      },
    })
  }

  const canScan = text.trim().length > 0

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Contract input and live risk scanner"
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
        className="relative z-10 flex h-full w-full max-w-5xl flex-col border-l border-border bg-white/88 shadow-2xl backdrop-blur-2xl"
      >
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-6 py-4">
          <div className="flex items-center gap-3">
            <span className="inline-block h-2.5 w-2.5 bg-violet" />
            <div>
              <h2 className="font-sans text-sm font-bold tracking-[0.12em] text-ink uppercase">
                X-Ray Contract Studio
              </h2>
              <p className="font-mono text-[11px] text-muted">
                Paste any agreement or drop a .txt / .md file for real-time clause triage
              </p>
            </div>
          </div>

          <button
            type="button"
            data-cursor="active"
            aria-label="Close contract studio"
            onClick={animateClose}
            className="inline-flex h-9 w-9 items-center justify-center border border-border bg-surface text-ink transition-colors hover:border-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/70 px-6 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
              Load Preset:
            </span>
            {presets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                data-cursor="active"
                onClick={() => {
                  setTitle(preset.name)
                  setText(preset.text)
                  setLoadedFilename(null)
                  setFileError(null)
                  onResetToPreset?.(preset)
                }}
                className="border border-border bg-surface px-2.5 py-1 font-mono text-[11px] text-ink transition-colors hover:border-violet hover:text-violet"
              >
                {preset.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) {
                  void loadFile(file)
                }
                event.target.value = ''
              }}
            />
            <button
              type="button"
              data-cursor="active"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink transition-colors hover:border-violet hover:text-violet"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload .txt / .md</span>
            </button>
            <button
              type="button"
              data-cursor="active"
              onClick={() => {
                setTitle('Custom Contract')
                setText('')
                setLoadedFilename(null)
                setFileError(null)
              }}
              className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-muted transition-colors hover:border-ink hover:text-ink"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 divide-y divide-border lg:grid-cols-12 lg:divide-x lg:divide-y-0">
          <div
            onDragEnter={handleDragEnter}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            className="relative flex min-h-0 flex-col p-6 lg:col-span-7"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="contract-title-input"
                className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase"
              >
                Contract Title
              </label>
              {loadedFilename && (
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-violet">
                  <FileText className="h-3.5 w-3.5" />
                  <span>{loadedFilename}</span>
                </span>
              )}
            </div>

            <input
              id="contract-title-input"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Master Services Agreement"
              className="mb-4 w-full border border-border bg-surface px-3.5 py-2 font-sans text-sm font-medium text-ink outline-none transition-colors focus:border-violet"
            />

            <div className="mb-2 flex items-center justify-between font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              <label htmlFor="contract-body-input">Raw Contract Text</label>
              <span>{text.length} chars</span>
            </div>

            <textarea
              id="contract-body-input"
              data-lenis-prevent
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Paste any contract or drag-and-drop a .txt / .md file here..."
              className="min-h-[260px] flex-1 resize-none border border-border bg-surface p-4 font-mono text-xs leading-relaxed text-ink outline-none transition-colors focus:border-violet"
            />

            {fileError && (
              <p className="mt-2 font-mono text-[11px] text-amber">
                {fileError}
              </p>
            )}

            {isDragging && (
              <div className="pointer-events-none absolute inset-4 flex flex-col items-center justify-center border-2 border-dashed border-violet bg-violet/10 backdrop-blur-xs">
                <Upload className="mb-2 h-6 w-6 text-violet" />
                <span className="font-mono text-xs font-semibold tracking-wider text-violet uppercase">
                  Drop .txt or .md contract file
                </span>
              </div>
            )}
          </div>

          <div
            data-lenis-prevent
            className="flex min-h-0 flex-col overflow-y-auto bg-background/60 p-6 lg:col-span-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
                Live Risk Telemetry
              </span>
              <span
                className={`border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${RISK_STYLES[liveAudit.overallRisk]}`}
              >
                {liveAudit.overallRisk} · {liveAudit.riskScore}/100 ({liveAudit.riskGrade})
              </span>
            </div>

            <div className="mb-5 grid grid-cols-3 border border-border bg-surface">
              <div className="border-r border-border p-3">
                <div className="font-mono text-[10px] text-muted uppercase">
                  Clauses
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-ink">
                  {liveAudit.clauses.length}
                </div>
              </div>
              <div className="border-r border-border p-3">
                <div className="font-mono text-[10px] text-muted uppercase">
                  Traps
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-violet">
                  {liveAudit.traps.length}
                </div>
              </div>
              <div className="p-3">
                <div className="font-mono text-[10px] text-muted uppercase">
                  Deadlines
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold tabular-nums text-amber">
                  {liveAudit.deadlines.length}
                </div>
              </div>
            </div>

            <div className="mb-2 font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              Detected Red Flags ({liveAudit.traps.length})
            </div>

            {liveAudit.clauses.length === 0 ? (
              <div className="border border-dashed border-border bg-surface/80 p-5 font-mono text-xs text-muted">
                Paste contract clauses on the left to inspect real-time trap detection.
              </div>
            ) : liveAudit.traps.length === 0 ? (
              <div className="flex items-start gap-2.5 border border-emerald/35 bg-emerald/10 p-4 text-xs text-emerald">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  No high-risk or medium-risk trap patterns detected across{' '}
                  {liveAudit.clauses.length} parsed clauses.
                </span>
              </div>
            ) : (
              <ul className="space-y-2.5">
                {liveAudit.traps.map((trap) => (
                  <li
                    key={trap.id}
                    className="border border-border bg-surface p-3.5"
                  >
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-semibold tracking-wider text-ink uppercase">
                        <AlertTriangle
                          className={`h-3 w-3 ${
                            trap.risk === 'high' ? 'text-violet' : 'text-amber'
                          }`}
                        />
                        <span>{trap.category}</span>
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 font-mono text-[9px] uppercase ${RISK_STYLES[trap.risk]}`}
                      >
                        {trap.risk}
                      </span>
                    </div>
                    <p className="text-xs font-medium text-ink">{trap.label}</p>
                    <p className="mt-1 line-clamp-2 font-mono text-[11px] text-muted">
                      "{trap.matchedText}"
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-border bg-surface/95 px-6 py-4">
          <span className="font-mono text-[11px] text-muted">
            {liveAudit.clauses.length} clauses · {liveAudit.counts.high} high ·{' '}
            {liveAudit.counts.medium} medium · {liveAudit.counts.low} safe
          </span>

          <div className="flex items-center gap-3">
            <button
              type="button"
              data-cursor="active"
              onClick={animateClose}
              className="border border-border bg-surface px-4 py-2.5 font-mono text-xs tracking-wider text-muted uppercase transition-colors hover:border-ink hover:text-ink"
            >
              Cancel
            </button>
            <button
              type="button"
              data-cursor="active"
              disabled={!canScan}
              onClick={handleRunScan}
              className="inline-flex items-center gap-2 border border-violet bg-violet px-5 py-2.5 font-mono text-xs font-semibold tracking-[0.12em] text-white uppercase transition-colors hover:bg-ink hover:border-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              <ScanLine className="h-4 w-4" />
              <span>Fire 3D X-Ray Re-Scan</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export function ContractModal({
  isOpen,
  ...rest
}: ContractModalProps) {
  if (!isOpen) {
    return null
  }
  return <ContractModalStudio {...rest} />
}


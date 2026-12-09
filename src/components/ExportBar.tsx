import { useEffect, useRef, useState } from 'react'
import {
  Check,
  FileCode2,
  FileDown,
  FileDiff,
  Link2,
  Printer,
  ScanLine,
} from 'lucide-react'
import type { FullContractAudit } from '../lib/auditEngine'
import {
  buildJsonReport,
  buildMarkdownReport,
  buildShareUrl,
  copyText,
  downloadTextFile,
  slugifyFilename,
} from '../lib/shareState'
import type { ContractPreset } from '../types/clause'

export interface ExportBarProps {
  audit: FullContractAudit
  contractId: string
  rawText: string
  presets: ContractPreset[]
  bookmarkedIds: string[]
  onOpenStudio: () => void
  onOpenNegotiation: () => void
}

type FeedbackAction = 'markdown' | 'json' | 'share' | null

export function ExportBar({
  audit,
  contractId,
  rawText,
  presets,
  bookmarkedIds,
  onOpenStudio,
  onOpenNegotiation,
}: ExportBarProps) {
  const [feedback, setFeedback] = useState<FeedbackAction>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const triggerFeedback = (action: Exclude<FeedbackAction, null>) => {
    setFeedback(action)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setFeedback(null)
    }, 2000)
  }

  const handleDownloadMarkdown = () => {
    const markdown = buildMarkdownReport(audit, bookmarkedIds)
    const filename = `${slugifyFilename(audit.title)}-audit.md`
    downloadTextFile(filename, markdown, 'text/markdown;charset=utf-8')
    triggerFeedback('markdown')
  }

  const handleDownloadJson = () => {
    const json = buildJsonReport(audit, contractId, bookmarkedIds)
    const filename = `${slugifyFilename(audit.title)}-audit.json`
    downloadTextFile(filename, json, 'application/json;charset=utf-8')
    triggerFeedback('json')
  }

  const handleShareLink = async () => {
    const shareUrl = await buildShareUrl({
      contractId,
      title: audit.title,
      rawText,
      presets,
    })
    window.history.replaceState(null, '', shareUrl)
    await copyText(shareUrl)
    triggerFeedback('share')
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <section
      aria-label="Audit export and sharing"
      className="print:hidden border-t border-border/75 py-14 sm:py-20"
    >
      <div className="border border-border bg-white/85 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-5 py-4 sm:px-7">
          <div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              02 // Audit Export & Portable Share State
            </div>
            <h2 className="mt-1 font-sans text-lg font-semibold tracking-tight text-ink sm:text-xl">
              {audit.title}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="border border-border bg-background px-2.5 py-1 text-ink">
              SCORE {String(audit.riskScore).padStart(2, '0')}/100 · GRADE{' '}
              {audit.riskGrade}
            </span>
            <span className="border border-violet/30 bg-violet/10 px-2.5 py-1 text-violet">
              {audit.traps.length} TRAPS
            </span>
            <span className="border border-border bg-surface px-2.5 py-1 text-muted">
              {audit.deadlines.length} DEADLINES
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 p-5 sm:grid-cols-2 sm:p-7 lg:grid-cols-4">
          <button
            type="button"
            data-cursor="active"
            onClick={handleDownloadMarkdown}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
              feedback === 'markdown'
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
            }`}
          >
            {feedback === 'markdown' ? (
              <>
                <Check className="h-4 w-4" />
                <span>Report Saved (.MD)</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                <span>Markdown Report</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={handleDownloadJson}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
              feedback === 'json'
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-border bg-surface text-ink hover:border-violet hover:text-violet'
            }`}
          >
            {feedback === 'json' ? (
              <>
                <Check className="h-4 w-4" />
                <span>JSON Exported</span>
              </>
            ) : (
              <>
                <FileCode2 className="h-4 w-4" />
                <span>JSON Export</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => void handleShareLink()}
            className={`inline-flex min-h-[44px] items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
              feedback === 'share'
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-border bg-surface text-ink hover:border-violet hover:text-violet'
            }`}
          >
            {feedback === 'share' ? (
              <>
                <Check className="h-4 w-4" />
                <span>Share Link Copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                <span>Compressed Share URL</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 border border-border bg-surface px-4 py-3 font-mono text-xs font-medium tracking-wider text-ink uppercase transition-colors hover:border-ink"
          >
            <Printer className="h-4 w-4" />
            <span>Print / PDF</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 px-5 py-3.5 sm:px-7">
          <span className="font-mono text-[11px] text-muted">
            ClauseLens Studio · Client-side deterministic audit
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-cursor="active"
              onClick={onOpenNegotiation}
              className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink uppercase transition-colors hover:border-violet hover:text-violet"
            >
              <FileDiff className="h-3.5 w-3.5" />
              <span>Open Redline Suite</span>
            </button>

            <button
              type="button"
              data-cursor="active"
              onClick={onOpenStudio}
              className="inline-flex items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink uppercase transition-colors hover:border-violet hover:text-violet"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span>New Contract Scan</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}


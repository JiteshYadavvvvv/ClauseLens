import { useEffect, useRef, useState } from 'react'
import {
  Check,
  FileCode2,
  FileDown,
  Link2,
  MessageSquareHeart,
  Plus,
  Printer,
} from 'lucide-react'
import {
  buildFosterContributingMarkdown,
  buildFosterShareUrl,
  buildFosterSnapshotJson,
  getFosterSnapshotFilename,
} from '../lib/fosterShare'
import { copyText, downloadTextFile } from '../lib/shareState'
import type { FosterMetrics, FosterPlaybook } from '../types/foster'

export interface FosterExportBarProps {
  playbook: FosterPlaybook
  metrics: FosterMetrics
  onOpenMentor: () => void
  onOpenPlaybookModal: () => void
}

type ExportFeedback = 'contributing' | 'json' | 'share' | null

export function FosterExportBar({
  playbook,
  metrics,
  onOpenMentor,
  onOpenPlaybookModal,
}: FosterExportBarProps) {
  const [feedback, setFeedback] = useState<ExportFeedback>(null)
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
      }
    }
  }, [])

  const triggerFeedback = (kind: Exclude<ExportFeedback, null>) => {
    setFeedback(kind)
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
    }
    timerRef.current = window.setTimeout(() => {
      setFeedback(null)
    }, 2000)
  }

  const handleDownloadContributing = () => {
    const markdown = buildFosterContributingMarkdown(playbook, metrics)
    downloadTextFile(
      getFosterSnapshotFilename(playbook, 'md'),
      markdown,
      'text/markdown;charset=utf-8',
    )
    triggerFeedback('contributing')
  }

  const handleDownloadJson = () => {
    const json = buildFosterSnapshotJson(playbook, metrics)
    downloadTextFile(
      getFosterSnapshotFilename(playbook, 'json'),
      json,
      'application/json;charset=utf-8',
    )
    triggerFeedback('json')
  }

  const handleShareSnapshot = async () => {
    const url = await buildFosterShareUrl(playbook)
    window.history.replaceState(null, '', url)
    await copyText(url)
    triggerFeedback('share')
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <section
      aria-label="Foster playbook export and sharing"
      className="border-t border-border/75 py-12 print:hidden sm:py-16"
    >
      <div className="border border-border bg-white/85 backdrop-blur-xl">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-7">
          <div>
            <div className="font-mono text-[10px] tracking-[0.16em] text-muted uppercase">
              02 // Playbook Snapshot Export & Portable Share URL
            </div>
            <h2 className="mt-1 font-sans text-lg font-semibold tracking-tight text-ink sm:text-xl">
              {playbook.name} ({playbook.repoSlug})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] tabular-nums">
            <span className="border border-border bg-background px-2.5 py-1 text-ink">
              MOMENTUM {String(metrics.momentumScore).padStart(2, '0')}/100
            </span>
            <span className="border border-violet/30 bg-violet/10 px-2.5 py-1 text-violet">
              STAGE: {playbook.currentStage.toUpperCase()}
            </span>
            <span className="border border-border bg-surface px-2.5 py-1 text-muted">
              READINESS {metrics.readinessScore}%
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 sm:p-7 lg:grid-cols-4">
          <button
            type="button"
            data-cursor="active"
            onClick={handleDownloadContributing}
            className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
              feedback === 'contributing'
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-ink bg-ink text-white hover:border-violet hover:bg-violet'
            }`}
          >
            {feedback === 'contributing' ? (
              <>
                <Check className="h-4 w-4" />
                <span>CONTRIBUTING.md Saved</span>
              </>
            ) : (
              <>
                <FileDown className="h-4 w-4" />
                <span>CONTRIBUTING.md</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={handleDownloadJson}
            className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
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
                <span>Snapshot .JSON</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={() => void handleShareSnapshot()}
            className={`inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 border px-4 py-3 font-mono text-xs font-medium tracking-wider uppercase transition-colors ${
              feedback === 'share'
                ? 'border-emerald/45 bg-emerald/10 text-emerald'
                : 'border-border bg-surface text-ink hover:border-violet hover:text-violet'
            }`}
          >
            {feedback === 'share' ? (
              <>
                <Check className="h-4 w-4" />
                <span>Snapshot URL Copied</span>
              </>
            ) : (
              <>
                <Link2 className="h-4 w-4" />
                <span>Share Playbook URL</span>
              </>
            )}
          </button>

          <button
            type="button"
            data-cursor="active"
            onClick={handlePrint}
            className="inline-flex min-h-[44px] touch-manipulation items-center justify-center gap-2 border border-border bg-surface px-4 py-3 font-mono text-xs font-medium tracking-wider text-ink uppercase transition-colors hover:border-ink"
          >
            <Printer className="h-4 w-4" />
            <span>Print / PDF</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/60 px-4 py-3.5 sm:px-7">
          <span className="font-mono text-[11px] text-muted">
            Shortcuts: [1–4] Jump Stage · [N] New Milestone / Track
          </span>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-cursor="active"
              onClick={onOpenMentor}
              className="inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink uppercase transition-colors hover:border-violet hover:text-violet"
            >
              <MessageSquareHeart className="h-3.5 w-3.5 text-violet" />
              <span>Mentor Kit</span>
            </button>

            <button
              type="button"
              data-cursor="active"
              onClick={onOpenPlaybookModal}
              className="inline-flex min-h-[40px] touch-manipulation items-center gap-1.5 border border-border bg-surface px-3 py-1.5 font-mono text-[11px] text-ink uppercase transition-colors hover:border-violet hover:text-violet"
            >
              <Plus className="h-3.5 w-3.5 text-violet" />
              <span>New Milestone / Track</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}


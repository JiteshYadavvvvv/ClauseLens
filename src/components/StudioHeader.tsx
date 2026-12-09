import { useEffect, useRef } from 'react'
import { FileDiff, ScanLine, Sparkles } from 'lucide-react'
import type { FullContractAudit } from '../lib/auditEngine'
import type { ContractPreset, RiskLevel } from '../types/clause'

export interface StudioHeaderProps {
  audit: FullContractAudit
  presets: ContractPreset[]
  activePresetId: string
  onSelectPreset: (presetId: string) => void
  onOpenStudio?: () => void
  onOpenNegotiation?: () => void
  onOpenGemini?: () => void
  onSwitchToFoster?: () => void
  geminiActive?: boolean
  geminiAnalyzing?: boolean
  negotiationCount?: number
}

const RISK_PILL_STYLES: Record<
  RiskLevel,
  { badge: string; dot: string; label: string }
> = {
  high: {
    badge: 'border-violet/35 bg-violet/10 text-violet',
    dot: 'bg-violet shadow-[0_0_8px_rgba(124,58,237,0.65)]',
    label: 'HIGH RISK',
  },
  medium: {
    badge: 'border-amber/35 bg-amber/10 text-amber',
    dot: 'bg-amber',
    label: 'MEDIUM RISK',
  },
  low: {
    badge: 'border-emerald/35 bg-emerald/10 text-emerald',
    dot: 'bg-emerald',
    label: 'LOW RISK',
  },
}

function getShortPresetLabel(name: string): string {
  if (name.includes('Freelance')) {
    return '01 Freelance'
  }
  if (name.includes('Residential')) {
    return '02 Lease'
  }
  if (name.includes('Enterprise')) {
    return '03 SaaS'
  }
  return name
}

export function StudioHeader({
  audit,
  presets,
  activePresetId,
  onSelectPreset,
  onOpenStudio,
  onOpenNegotiation,
  onOpenGemini,
  onSwitchToFoster,
  geminiActive = false,
  geminiAnalyzing = false,
  negotiationCount,
}: StudioHeaderProps) {
  const coordsRef = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    let pointerX = 0
    let pointerY = 0

    const renderCoords = () => {
      if (!coordsRef.current) {
        return
      }
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight,
      )
      const z = Math.min(1, Math.max(0, window.scrollY / maxScroll))
      const xText = String(Math.round(pointerX)).padStart(4, '0')
      const yText = String(Math.round(pointerY)).padStart(4, '0')
      coordsRef.current.textContent = `X:${xText} Y:${yText} Z:${z.toFixed(2)}`
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        return
      }
      pointerX = event.clientX
      pointerY = event.clientY
      renderCoords()
    }

    const onScroll = () => {
      renderCoords()
    }

    renderCoords()
    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('scroll', onScroll)
    }
  }, [])

  const riskStyle = RISK_PILL_STYLES[audit.overallRisk]

  return (
    <header className="fixed inset-x-0 top-0 z-30 border-b border-border bg-background/85 backdrop-blur-md print:hidden">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2.5 border-x border-border/65 px-3.5 py-2.5 sm:gap-3 sm:px-6">
        <div className="flex items-center gap-3 sm:gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-block h-2 w-2 bg-violet" />
            <span className="font-sans text-xs font-bold tracking-[0.14em] text-ink uppercase">
              ClauseLens
            </span>
          </div>
          {onSwitchToFoster && (
            <button
              type="button"
              data-cursor="active"
              onClick={onSwitchToFoster}
              className="border border-border bg-surface px-2 py-0.5 font-mono text-[10px] tracking-wider text-muted uppercase transition-colors hover:border-violet hover:text-violet"
            >
              Foster
            </button>
          )}
          <span
            ref={coordsRef}
            className="hidden border-l border-border pl-4 font-mono text-[11px] tabular-nums text-muted md:inline-block"
          >
            X:0000 Y:0000 Z:0.00
          </span>
        </div>

        <nav
          aria-label="Contract presets"
          className="order-3 flex w-full border border-border bg-surface sm:order-2 sm:w-auto"
        >
          {presets.map((preset) => {
            const isActive = preset.id === activePresetId
            return (
              <button
                key={preset.id}
                type="button"
                data-cursor="active"
                onClick={() => onSelectPreset(preset.id)}
                className={`flex-1 border-r border-border px-3 py-1.5 font-mono text-[11px] tracking-wider uppercase transition-colors last:border-r-0 sm:flex-none ${
                  isActive
                    ? 'bg-ink text-white'
                    : 'bg-surface text-muted hover:bg-background hover:text-ink'
                }`}
              >
                {getShortPresetLabel(preset.name)}
              </button>
            )
          })}
        </nav>

        <div className="order-2 flex items-center gap-2 sm:order-3">
          {onOpenGemini && (
            <button
              type="button"
              data-cursor="active"
              onClick={onOpenGemini}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider uppercase transition-colors sm:px-3 sm:text-[11px] ${
                geminiActive
                  ? 'border-violet bg-violet/10 text-violet hover:bg-violet hover:text-white'
                  : 'border-border bg-surface text-muted hover:border-violet hover:text-violet'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span className="hidden md:inline">
                {geminiAnalyzing
                  ? 'AI Scan...'
                  : geminiActive
                    ? 'AI: Neon'
                    : 'AI Key'}
              </span>
            </button>
          )}

          {onOpenStudio && (
            <button
              type="button"
              data-cursor="active"
              onClick={onOpenStudio}
              className="inline-flex items-center gap-1.5 border border-ink bg-surface px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-ink uppercase transition-colors hover:border-violet hover:bg-violet hover:text-white sm:px-3 sm:text-[11px]"
            >
              <ScanLine className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Paste / Scan</span>
              <span className="sm:hidden">Scan</span>
            </button>
          )}

          {onOpenNegotiation && (
            <button
              type="button"
              data-cursor="active"
              onClick={onOpenNegotiation}
              className="inline-flex items-center gap-1.5 border border-border bg-surface px-2.5 py-1 font-mono text-[10px] font-medium tracking-wider text-ink uppercase transition-colors hover:border-violet hover:text-violet sm:px-3 sm:text-[11px]"
            >
              <FileDiff className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Redlines</span>
              {typeof negotiationCount === 'number' && (
                <span className="bg-violet/10 px-1.5 py-0.5 text-[10px] font-semibold text-violet">
                  {negotiationCount}
                </span>
              )}
            </button>
          )}

          <div
            data-cursor="active"
            className={`flex items-center gap-2 border px-2.5 py-1 font-mono text-[10px] font-medium tabular-nums sm:gap-2.5 sm:px-3 sm:text-[11px] ${riskStyle.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${riskStyle.dot}`} />
            <span className="hidden sm:inline">{riskStyle.label}</span>
            <span className="border-current/25 font-semibold sm:border-l sm:pl-2.5">
              {String(audit.riskScore).padStart(2, '0')}/100
            </span>
            <span className="bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">
              {audit.riskGrade}
            </span>
          </div>
        </div>
      </div>
    </header>
  )
}

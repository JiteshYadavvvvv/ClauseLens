import { useCallback, useEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import {
  Eye,
  EyeOff,
  KeyRound,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import type { GeminiConfig } from '../lib/geminiAnalyzer'

export interface GeminiKeyModalProps {
  isOpen: boolean
  config: GeminiConfig
  isAnalyzing: boolean
  lastError?: string | null
  onClose: () => void
  onSaveConfig: (config: GeminiConfig, triggerDeepScan: boolean) => void
  onClearKey: () => void
}

function GeminiKeyModalContent({
  config,
  isAnalyzing,
  lastError,
  onClose,
  onSaveConfig,
  onClearKey,
}: Omit<GeminiKeyModalProps, 'isOpen'>) {
  const backdropRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const closingRef = useRef(false)

  const [apiKey, setApiKey] = useState(config.apiKey)
  const [enabled, setEnabled] = useState(config.enabled)
  const [showKey, setShowKey] = useState(false)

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
      y: 16,
      opacity: 0,
      duration: 0.22,
      ease: 'power2.in',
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
        gsap.set(panelRef.current, { y: 0, opacity: 1 })
        return
      }

      gsap.fromTo(
        backdropRef.current,
        { opacity: 0 },
        { opacity: 1, duration: 0.24, ease: 'power2.out' },
      )
      gsap.fromTo(
        panelRef.current,
        { y: 18, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.32, ease: 'power3.out' },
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

  const trimmedKey = apiKey.trim()
  const canEnable = trimmedKey.length > 0

  const handleSave = (triggerDeepScan: boolean) => {
    onSaveConfig(
      {
        apiKey: trimmedKey,
        enabled: canEnable ? (triggerDeepScan ? true : enabled) : false,
      },
      triggerDeepScan && canEnable,
    )
    animateClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Optional Gemini deep analysis settings"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        ref={backdropRef}
        onClick={animateClose}
        className="fixed inset-0 bg-ink/30 backdrop-blur-sm"
      />

      <div
        ref={panelRef}
        data-lenis-prevent
        className="relative z-10 w-full max-w-xl border border-border bg-white/95 shadow-2xl backdrop-blur-2xl"
      >
        <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-4 w-4 text-violet" />
            <h2 className="font-sans text-sm font-bold tracking-[0.12em] text-ink uppercase">
              Gemini Deep Analysis
            </h2>
          </div>

          <button
            type="button"
            data-cursor="active"
            aria-label="Close Gemini settings"
            onClick={animateClose}
            className="inline-flex h-8 w-8 items-center justify-center border border-border bg-surface text-ink transition-colors hover:border-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </header>

        <div className="space-y-5 p-6">
          <div className="flex items-start gap-3 border border-amber/35 bg-amber/10 p-4 text-xs leading-relaxed text-ink">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber" />
            <div>
              <p className="font-semibold">Client-Side Privacy Notice</p>
              <p className="mt-1 text-ink/80">
                Your Gemini API key is stored only in your browser&apos;s current
                session state (`sessionStorage`) and sent directly to Google&apos;s
                Gemini API (`generativelanguage.googleapis.com`) using the
                `x-goog-api-key` header. If no key is provided or a request
                fails, ClauseLens seamlessly falls back to the local rule engine.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="gemini-api-key-input"
                className="inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.14em] text-muted uppercase"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>Gemini API Key (gemini-4-neon)</span>
              </label>

              {trimmedKey && (
                <button
                  type="button"
                  data-cursor="active"
                  onClick={() => {
                    setApiKey('')
                    setEnabled(false)
                    onClearKey()
                  }}
                  className="inline-flex items-center gap-1 font-mono text-[10px] tracking-wider text-violet uppercase hover:underline"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear Key</span>
                </button>
              )}
            </div>

            <div className="flex border border-border bg-surface focus-within:border-violet">
              <input
                id="gemini-api-key-input"
                type={showKey ? 'text' : 'password'}
                value={apiKey}
                onChange={(event) => {
                  const next = event.target.value
                  setApiKey(next)
                  if (next.trim() && !enabled) {
                    setEnabled(true)
                  }
                  if (!next.trim()) {
                    setEnabled(false)
                  }
                }}
                placeholder="Paste your Gemini API key..."
                autoComplete="off"
                className="w-full bg-transparent px-3.5 py-2.5 font-mono text-xs text-ink outline-none"
              />
              <button
                type="button"
                data-cursor="active"
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                onClick={() => setShowKey((prev) => !prev)}
                className="border-l border-border px-3 text-muted hover:text-ink"
              >
                {showKey ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between border border-border bg-background/70 px-4 py-3">
            <div>
              <div className="font-mono text-xs font-medium text-ink">
                Enable AI Deep Clause Analysis
              </div>
              <div className="font-mono text-[11px] text-muted">
                Enriches risk scores, summaries, rewrites, and negotiation notes
              </div>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={enabled && canEnable}
              disabled={!canEnable}
              data-cursor="active"
              onClick={() => setEnabled((prev) => !prev)}
              className={`relative h-6 w-11 border transition-colors disabled:opacity-40 ${
                enabled && canEnable
                  ? 'border-violet bg-violet'
                  : 'border-border bg-surface'
              }`}
            >
              <span
                className={`block h-4 w-4 bg-white shadow-xs transition-transform ${
                  enabled && canEnable ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {lastError && (
            <div className="border border-amber/40 bg-amber/10 px-3.5 py-2.5 font-mono text-[11px] text-amber">
              Fallback active: {lastError}
            </div>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/70 px-6 py-4">
          <button
            type="button"
            data-cursor="active"
            onClick={() => {
              setApiKey('')
              setEnabled(false)
              onClearKey()
              animateClose()
            }}
            className="inline-flex items-center gap-1.5 border border-border bg-surface px-3.5 py-2 font-mono text-[11px] text-muted uppercase transition-colors hover:border-ink hover:text-ink"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear & Local Only</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-cursor="active"
              onClick={() => handleSave(false)}
              className="border border-border bg-surface px-4 py-2 font-mono text-[11px] font-medium text-ink uppercase transition-colors hover:border-ink"
            >
              Save
            </button>
            <button
              type="button"
              data-cursor="active"
              disabled={!canEnable || isAnalyzing}
              onClick={() => handleSave(true)}
              className="inline-flex items-center gap-1.5 border border-violet bg-violet px-4 py-2 font-mono text-[11px] font-semibold text-white uppercase transition-colors hover:border-ink hover:bg-ink disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isAnalyzing ? 'Scanning...' : 'Run Deep Scan'}</span>
            </button>
          </div>
        </footer>
      </div>
    </div>
  )
}

export function GeminiKeyModal({ isOpen, ...rest }: GeminiKeyModalProps) {
  if (!isOpen) {
    return null
  }
  return <GeminiKeyModalContent {...rest} />
}


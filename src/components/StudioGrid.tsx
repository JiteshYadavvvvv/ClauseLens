import { useId } from 'react'

export function StudioGrid() {
  const noiseId = `studio-grain-${useId().replaceAll(':', '')}`

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 select-none overflow-hidden bg-background print:hidden"
    >
      <div className="mx-auto grid h-full max-w-7xl grid-cols-2 border-l border-border/65 px-0 md:grid-cols-4 lg:grid-cols-6">
        <div className="h-full border-r border-border/65" />
        <div className="h-full border-r border-border/65" />
        <div className="hidden h-full border-r border-border/65 md:block" />
        <div className="hidden h-full border-r border-border/65 md:block" />
        <div className="hidden h-full border-r border-border/65 lg:block" />
        <div className="hidden h-full border-r border-border/65 lg:block" />
      </div>

      <svg
        className="absolute inset-0 h-full w-full opacity-[0.032] mix-blend-multiply"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id={noiseId}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="4"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#${noiseId})`} />
      </svg>
    </div>
  )
}


import { Environment, Lightformer } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  Component,
  type MutableRefObject,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'
import type { FosterMetrics, FosterStage, StageBreakdown } from '../types/foster'

gsap.registerPlugin(ScrollTrigger)

export interface FosterStage3DProps {
  metrics: FosterMetrics
  activeStage?: FosterStage
  onSelectStage?: (stage: FosterStage) => void
  className?: string
}

interface MotionState {
  targetScroll: number
  smoothScroll: number
  targetMouseX: number
  targetMouseY: number
  smoothMouseX: number
  smoothMouseY: number
}

interface NodePlacement {
  stage: FosterStage
  position: [number, number, number]
  variant: 'seed' | 'facet' | 'hub' | 'crown'
}

const STUDIO_BG = '#F7F7F9'

const NODE_PLACEMENTS: NodePlacement[] = [
  { stage: 'Discovery', position: [-2.4, -0.72, 0.38], variant: 'seed' },
  { stage: 'First PR', position: [-0.82, -0.14, -0.46], variant: 'facet' },
  { stage: 'Maintainer Track', position: [0.84, 0.34, 0.44], variant: 'hub' },
  { stage: 'Core Steward', position: [2.4, 0.88, -0.22], variant: 'crown' },
]

function checkWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false
  }
  try {
    const canvas = document.createElement('canvas')
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') ||
          canvas.getContext('webgl') ||
          canvas.getContext('experimental-webgl')),
    )
  } catch {
    return false
  }
}

interface BoundaryProps {
  fallback: ReactNode
  children: ReactNode
}

interface BoundaryState {
  hasError: boolean
}

class CanvasErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { hasError: false }

  static getDerivedStateFromError(): BoundaryState {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

function renderStageGeometry(variant: NodePlacement['variant']) {
  if (variant === 'seed') {
    return <octahedronGeometry args={[0.52, 0]} />
  }
  if (variant === 'facet') {
    return <icosahedronGeometry args={[0.52, 0]} />
  }
  if (variant === 'hub') {
    return <dodecahedronGeometry args={[0.52, 0]} />
  }
  return <octahedronGeometry args={[0.58, 1]} />
}

function FosterStageNode({
  placement,
  breakdown,
  isFocused,
  reducedMotion,
  onSelectStage,
}: {
  placement: NodePlacement
  breakdown: StageBreakdown
  isFocused: boolean
  reducedMotion: boolean
  onSelectStage?: (stage: FosterStage) => void
}) {
  const groupRef = useRef<THREE.Group>(null)
  const shellRef = useRef<THREE.Mesh>(null)
  const coreRef = useRef<THREE.Mesh>(null)
  const coreMatRef = useRef<THREE.MeshStandardMaterial>(null)
  const haloRef = useRef<THREE.Mesh>(null)

  const ratio = breakdown.completionRatio
  const hasBlockers = breakdown.openBlockers > 0

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const damp = 1 - Math.exp(-6 * dt)

    if (groupRef.current) {
      const targetScale = 0.78 + ratio * 0.34 + (isFocused ? 0.26 : 0)
      const nextScale = THREE.MathUtils.lerp(
        groupRef.current.scale.x,
        targetScale,
        damp,
      )
      groupRef.current.scale.setScalar(nextScale)

      if (!reducedMotion) {
        const phase = placement.position[0] * 0.7
        groupRef.current.position.y =
          placement.position[1] +
          Math.sin(state.clock.elapsedTime * 1.05 + phase) * 0.08
      }
    }

    if (shellRef.current && !reducedMotion) {
      shellRef.current.rotation.y += dt * (0.22 + ratio * 0.38)
      shellRef.current.rotation.x += dt * 0.08
    }

    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y -= dt * (0.36 + ratio * 0.45)
    }

    if (coreMatRef.current) {
      const pulseSpeed = 1.8 + ratio * 3.2
      const pulseWave = reducedMotion
        ? 0.5
        : 0.5 + 0.5 * Math.sin(state.clock.elapsedTime * pulseSpeed + placement.position[0])
      const baseEmissive = 0.55 + ratio * 1.35 + (isFocused ? 0.85 : 0)
      coreMatRef.current.emissiveIntensity = baseEmissive + pulseWave * (0.45 + ratio * 0.9)
    }

    if (haloRef.current) {
      const haloTarget = isFocused ? 1.08 : 0.001
      const nextHalo = THREE.MathUtils.lerp(
        haloRef.current.scale.x,
        haloTarget,
        damp,
      )
      haloRef.current.scale.setScalar(nextHalo)
      if (!reducedMotion && isFocused) {
        haloRef.current.rotation.z += dt * 0.55
      }
    }
  })

  const coreColor = breakdown.stageReady
    ? '#059669'
    : hasBlockers
      ? '#D97706'
      : '#7C3AED'

  return (
    <group
      ref={groupRef}
      position={placement.position}
      onClick={(event) => {
        if (onSelectStage) {
          event.stopPropagation()
          onSelectStage(placement.stage)
        }
      }}
    >
      <mesh ref={shellRef}>
        {renderStageGeometry(placement.variant)}
        <meshPhysicalMaterial
          color={isFocused ? '#F5F3FF' : '#FFFFFF'}
          roughness={0.24 - ratio * 0.14}
          metalness={0.04}
          transmission={0.82}
          thickness={1.15}
          ior={1.48}
          clearcoat={0.92}
          clearcoatRoughness={0.1}
          transparent
          opacity={0.92}
        />
      </mesh>

      <mesh ref={coreRef} scale={0.44 + ratio * 0.16}>
        <octahedronGeometry args={[0.45, 0]} />
        <meshStandardMaterial
          ref={coreMatRef}
          color="#DDD6FE"
          emissive={coreColor}
          emissiveIntensity={1.1}
          toneMapped={false}
        />
      </mesh>

      <mesh ref={haloRef} rotation={[Math.PI / 2 - 0.25, 0, 0]} scale={0.001}>
        <torusGeometry args={[0.78, 0.014, 12, 64]} />
        <meshStandardMaterial
          color="#C4B5FD"
          emissive="#7C3AED"
          emissiveIntensity={1.9}
          toneMapped={false}
          transparent
          opacity={0.78}
        />
      </mesh>
    </group>
  )
}

interface SplineLink {
  key: string
  fromStage: FosterStage
  toStage: FosterStage
  curve: THREE.CatmullRomCurve3
  geometry: THREE.TubeGeometry
  flowSpeed: number
  isHighlighted: boolean
}

function LatticeSplines({
  breakdowns,
  activeStage,
  momentumScore,
  reducedMotion,
}: {
  breakdowns: StageBreakdown[]
  activeStage: FosterStage
  momentumScore: number
  reducedMotion: boolean
}) {
  const pulseRefs = useRef<Array<THREE.Mesh | null>>([])
  const pulseOffsets = useRef<number[]>([0, 0.33, 0.66])
  const scratchPoint = useMemo(() => new THREE.Vector3(), [])

  const links = useMemo<SplineLink[]>(() => {
    const map = new Map(breakdowns.map((item) => [item.stage, item]))
    const result: SplineLink[] = []

    for (let i = 0; i < NODE_PLACEMENTS.length - 1; i += 1) {
      const from = NODE_PLACEMENTS[i]
      const to = NODE_PLACEMENTS[i + 1]
      const start = new THREE.Vector3(...from.position)
      const end = new THREE.Vector3(...to.position)
      const mid = start
        .clone()
        .add(end)
        .multiplyScalar(0.5)
      mid.y += i % 2 === 0 ? 0.38 : -0.28
      mid.z += i % 2 === 0 ? -0.35 : 0.38

      const curve = new THREE.CatmullRomCurve3([start, mid, end])
      const geometry = new THREE.TubeGeometry(curve, 36, 0.022, 10, false)
      const fromRatio = map.get(from.stage)?.completionRatio ?? 0
      const toRatio = map.get(to.stage)?.completionRatio ?? 0
      const isHighlighted =
        from.stage === activeStage || to.stage === activeStage

      const flowSpeed =
        0.18 +
        ((fromRatio + toRatio) * 0.5) * 0.42 +
        (momentumScore / 100) * 0.25 +
        (isHighlighted ? 0.32 : 0)

      result.push({
        key: `${from.stage}-${to.stage}`,
        fromStage: from.stage,
        toStage: to.stage,
        curve,
        geometry,
        flowSpeed,
        isHighlighted,
      })
    }

    return result
  }, [activeStage, breakdowns, momentumScore])

  useEffect(() => {
    return () => {
      for (const link of links) {
        link.geometry.dispose()
      }
    }
  }, [links])

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)

    links.forEach((link, index) => {
      const bead = pulseRefs.current[index]
      if (!bead) {
        return
      }
      if (!reducedMotion) {
        pulseOffsets.current[index] =
          (pulseOffsets.current[index] + dt * link.flowSpeed) % 1
      }
      link.curve.getPointAt(pulseOffsets.current[index], scratchPoint)
      bead.position.copy(scratchPoint)
    })
  })

  return (
    <group>
      {links.map((link, index) => (
        <group key={link.key}>
          <mesh geometry={link.geometry}>
            <meshStandardMaterial
              color="#A78BFA"
              emissive="#7C3AED"
              emissiveIntensity={link.isHighlighted ? 1.85 : 1.05}
              toneMapped={false}
              transparent
              opacity={link.isHighlighted ? 0.86 : 0.52}
            />
          </mesh>

          <mesh
            ref={(el) => {
              pulseRefs.current[index] = el
            }}
          >
            <sphereGeometry args={[link.isHighlighted ? 0.065 : 0.048, 12, 12]} />
            <meshStandardMaterial
              color="#F5F3FF"
              emissive="#7C3AED"
              emissiveIntensity={link.isHighlighted ? 2.8 : 1.9}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

function LatticeScene({
  metrics,
  activeStage,
  motionRef,
  reducedMotion,
  onSelectStage,
}: {
  metrics: FosterMetrics
  activeStage: FosterStage
  motionRef: MutableRefObject<MotionState>
  reducedMotion: boolean
  onSelectStage?: (stage: FosterStage) => void
}) {
  const rigRef = useRef<THREE.Group>(null)
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

  const breakdownByStage = useMemo(() => {
    return new Map(metrics.stageBreakdowns.map((item) => [item.stage, item]))
  }, [metrics.stageBreakdowns])

  const activePlacement = useMemo(
    () =>
      NODE_PLACEMENTS.find((item) => item.stage === activeStage) ??
      NODE_PLACEMENTS[0],
    [activeStage],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const motion = motionRef.current
    const scrollDamp = 1 - Math.exp(-5.5 * dt)
    const mouseDamp = 1 - Math.exp(-6.5 * dt)

    motion.smoothScroll = THREE.MathUtils.lerp(
      motion.smoothScroll,
      motion.targetScroll,
      scrollDamp,
    )
    motion.smoothMouseX = THREE.MathUtils.lerp(
      motion.smoothMouseX,
      motion.targetMouseX,
      mouseDamp,
    )
    motion.smoothMouseY = THREE.MathUtils.lerp(
      motion.smoothMouseY,
      motion.targetMouseY,
      mouseDamp,
    )

    const s = reducedMotion ? 0 : motion.smoothScroll
    const mx = reducedMotion ? 0 : motion.smoothMouseX
    const my = reducedMotion ? 0 : motion.smoothMouseY

    const camX =
      Math.sin(s * 0.95) * 1.45 +
      activePlacement.position[0] * 0.18 +
      mx * 0.55
    const camY =
      0.24 +
      s * 0.72 +
      activePlacement.position[1] * 0.2 +
      my * 0.35
    const camZ = 6.35 - Math.sin(s * Math.PI) * 1.1

    state.camera.position.set(camX, camY, camZ)
    lookTarget.set(
      activePlacement.position[0] * 0.24 + mx * 0.18,
      activePlacement.position[1] * 0.24 + my * 0.14,
      0,
    )
    state.camera.lookAt(lookTarget)

    if (rigRef.current) {
      rigRef.current.rotation.y = mx * 0.22
      rigRef.current.rotation.x = -my * 0.14
    }
  })

  return (
    <group ref={rigRef}>
      {NODE_PLACEMENTS.map((placement) => {
        const breakdown = breakdownByStage.get(placement.stage) ?? {
          stage: placement.stage,
          completedMilestones: 0,
          totalMilestones: 0,
          completionRatio: 0,
          openBlockers: 0,
          completedCheckIns: 0,
          totalCheckIns: 0,
          stageReady: false,
        }
        return (
          <FosterStageNode
            key={placement.stage}
            placement={placement}
            breakdown={breakdown}
            isFocused={activeStage === placement.stage}
            reducedMotion={reducedMotion}
            onSelectStage={onSelectStage}
          />
        )
      })}

      <LatticeSplines
        breakdowns={metrics.stageBreakdowns}
        activeStage={activeStage}
        momentumScore={metrics.momentumScore}
        reducedMotion={reducedMotion}
      />
    </group>
  )
}

function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.5} />
      <directionalLight position={[5, 6, 4]} intensity={1.15} color="#ffffff" />
      <directionalLight
        position={[-5, 4, -4]}
        intensity={1.35}
        color="#c4b5fd"
      />
      <directionalLight
        position={[4, -3, -5]}
        intensity={0.95}
        color="#ddd6fe"
      />
      <Environment resolution={256} frames={1}>
        <group rotation={[-Math.PI / 3, 0, 0]}>
          <Lightformer
            form="rect"
            intensity={2.4}
            color="#ffffff"
            position={[0, 5, -2]}
            scale={[10, 4, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.6}
            color="#ede9fe"
            position={[-6, 2, 2]}
            scale={[4, 8, 1]}
            target={[0, 0, 0]}
          />
          <Lightformer
            form="rect"
            intensity={1.4}
            color="#f8fafc"
            position={[6, -1, 2]}
            scale={[4, 8, 1]}
            target={[0, 0, 0]}
          />
        </group>
      </Environment>
    </>
  )
}

function FosterStage2DFallback({
  metrics,
  activeStage,
  onSelectStage,
  className,
  label = '2D Lattice Fallback',
}: {
  metrics: FosterMetrics
  activeStage: FosterStage
  onSelectStage?: (stage: FosterStage) => void
  className?: string
  label?: string
}) {
  return (
    <div
      className={`relative flex min-h-[280px] w-full flex-col justify-between border border-border bg-[#F7F7F9] p-4 sm:p-6 ${className ?? ''}`}
    >
      <div className="flex items-center justify-between font-mono text-[10px] tracking-[0.14em] text-muted uppercase">
        <span>{label}</span>
        <span>Momentum {metrics.momentumScore}/100</span>
      </div>

      <div className="relative my-6 grid grid-cols-2 gap-2 sm:flex sm:items-center sm:justify-between">
        <div className="absolute inset-x-6 top-1/2 hidden h-0.5 -translate-y-1/2 bg-[#7C3AED]/30 sm:block" />
        {metrics.stageBreakdowns.map((item, idx) => {
          const isFocused = item.stage === activeStage
          const pct = Math.round(item.completionRatio * 100)
          return (
            <button
              key={item.stage}
              type="button"
              onClick={() => onSelectStage?.(item.stage)}
              className={`relative z-10 flex flex-1 touch-manipulation flex-col items-center gap-2 border p-3 text-center transition-all ${
                isFocused
                  ? 'border-[#7C3AED] bg-white shadow-xs'
                  : 'border-border bg-white/80 hover:border-[#7C3AED]/50'
              }`}
            >
              <span className="font-mono text-[10px] text-muted">
                0{idx + 1}
              </span>
              <span
                className={`h-4 w-4 rotate-45 border ${
                  item.stageReady
                    ? 'border-[#059669] bg-[#059669]/20'
                    : isFocused
                      ? 'border-[#7C3AED] bg-[#7C3AED]'
                      : 'border-[#7C3AED]/50 bg-[#7C3AED]/15'
                }`}
              />
              <span className="font-sans text-xs font-semibold text-ink">
                {item.stage}
              </span>
              <span className="font-mono text-[10px] text-violet">{pct}%</span>
            </button>
          )
        })}
      </div>

      <div className="font-mono text-[10px] text-muted uppercase">
        Active Node: {activeStage} · Readiness {metrics.readinessScore}/100
      </div>
    </div>
  )
}

export function FosterStage3D({
  metrics,
  activeStage,
  onSelectStage,
  className,
}: FosterStage3DProps) {
  const focusedStage = activeStage ?? metrics.currentStage
  const [webglReady] = useState(() => checkWebGLSupport())
  const [contextLost, setContextLost] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  const motionRef = useRef<MotionState>({
    targetScroll: 0,
    smoothScroll: 0,
    targetMouseX: 0,
    targetMouseY: 0,
    smoothMouseX: 0,
    smoothMouseY: 0,
  })

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches)
    }
    mediaQuery.addEventListener('change', onChange)

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        return
      }
      const width = window.innerWidth || 1
      const height = window.innerHeight || 1
      motionRef.current.targetMouseX = (event.clientX / width) * 2 - 1
      motionRef.current.targetMouseY = -((event.clientY / height) * 2 - 1)
    }

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        motionRef.current.targetScroll = self.progress
      },
    })

    window.addEventListener('pointermove', onPointerMove, { passive: true })

    return () => {
      trigger.kill()
      window.removeEventListener('pointermove', onPointerMove)
      mediaQuery.removeEventListener('change', onChange)
    }
  }, [])

  if (!webglReady || contextLost) {
    return (
      <FosterStage2DFallback
        metrics={metrics}
        activeStage={focusedStage}
        onSelectStage={onSelectStage}
        className={className}
      />
    )
  }

  return (
    <CanvasErrorBoundary
      fallback={
        <FosterStage2DFallback
          metrics={metrics}
          activeStage={focusedStage}
          onSelectStage={onSelectStage}
          className={className}
        />
      }
    >
      <>
        <div
          className={`relative min-h-[340px] w-full overflow-hidden bg-[#F7F7F9] print:hidden ${className ?? ''}`}
        >
          <Canvas
            dpr={[1, 2]}
            camera={{ position: [0, 0.24, 6.35], fov: 38 }}
            gl={{
              alpha: true,
              antialias: true,
              powerPreference: 'high-performance',
            }}
            onCreated={({ gl }) => {
              gl.domElement.addEventListener(
                'webglcontextlost',
                (event) => {
                  event.preventDefault()
                  setContextLost(true)
                },
                { once: true },
              )
            }}
          >
            <fog attach="fog" args={[STUDIO_BG, 7, 16]} />
            <StudioLighting />
            <LatticeScene
              metrics={metrics}
              activeStage={focusedStage}
              motionRef={motionRef}
              reducedMotion={reducedMotion}
              onSelectStage={onSelectStage}
            />
          </Canvas>
        </div>

        <FosterStage2DFallback
          metrics={metrics}
          activeStage={focusedStage}
          onSelectStage={onSelectStage}
          label="Growth Lattice Summary"
          className="hidden print:flex print:min-h-0"
        />
      </>
    </CanvasErrorBoundary>
  )
}


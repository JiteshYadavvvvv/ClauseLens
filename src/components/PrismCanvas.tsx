import { Environment, Lightformer, MeshTransmissionMaterial } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  Component,
  type ComponentRef,
  type MutableRefObject,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'
import type { AnalyzedClause, ContractAudit, RiskLevel } from '../types/clause'

gsap.registerPlugin(ScrollTrigger)

export interface PrismCanvasProps {
  audit?: ContractAudit | null
  activeClauseId?: string | null
}

interface MotionState {
  targetScroll: number
  smoothScroll: number
  targetMouseX: number
  targetMouseY: number
  smoothMouseX: number
  smoothMouseY: number
  velocityEnergy: number
  lastPointerX: number
  lastPointerY: number
  lastPointerTime: number
  pointerInitialized: boolean
}

const FOG_COLOR = '#F7F7F9'
const TRANSMISSION_BG = new THREE.Color(FOG_COLOR)
const BASE_CHROMATIC_ABERRATION = 0.04
const BASE_DISTORTION = 0.06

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

function getFallbackDotClass(risk: RiskLevel): string {
  if (risk === 'high') {
    return 'bg-[#7C3AED] shadow-[0_0_8px_rgba(124,58,237,0.5)]'
  }
  if (risk === 'medium') {
    return 'bg-[#D97706]'
  }
  return 'bg-white border border-border'
}

function PrismFallback({
  clauses,
  activeClauseId,
}: {
  clauses: AnalyzedClause[]
  activeClauseId?: string | null
}) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] flex items-center justify-center overflow-hidden"
    >
      <div className="relative flex h-96 w-96 items-center justify-center">
        <div className="absolute h-72 w-72 rounded-full bg-[#7C3AED]/[0.06] blur-3xl" />
        <svg
          viewBox="0 0 240 240"
          className="h-64 w-64 opacity-70"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <polygon
            points="120,18 206,72 192,174 120,222 48,174 34,72"
            fill="url(#prismSurface)"
            stroke="#E4E4E9"
            strokeWidth="1.25"
          />
          <polyline
            points="120,18 120,222"
            stroke="#7C3AED"
            strokeOpacity="0.28"
            strokeWidth="1"
          />
          <polyline
            points="34,72 120,104 206,72"
            stroke="#7C3AED"
            strokeOpacity="0.22"
            strokeWidth="1"
          />
          <polyline
            points="48,174 120,104 192,174"
            stroke="#E4E4E9"
            strokeWidth="1"
          />
          <defs>
            <linearGradient
              id="prismSurface"
              x1="34"
              y1="18"
              x2="206"
              y2="222"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#FFFFFF" stopOpacity="0.88" />
              <stop offset="0.55" stopColor="#F3F0FF" stopOpacity="0.55" />
              <stop offset="1" stopColor="#FFFFFF" stopOpacity="0.8" />
            </linearGradient>
          </defs>
        </svg>

        {clauses.map((clause, index) => {
          const angle = (index / Math.max(1, clauses.length)) * Math.PI * 2
          const isFocused = activeClauseId === clause.id
          const x = isFocused ? 0 : Math.cos(angle) * 148
          const y = isFocused
            ? 0
            : Math.sin(angle) * 112 + Math.sin(angle * 2) * 18
          return (
            <span
              key={clause.id}
              style={{
                transform: `translate(${x}px, ${y}px) scale(${isFocused ? 1.65 : 1})`,
              }}
              className={`absolute h-2.5 w-2.5 rounded-sm transition-transform duration-300 ${getFallbackDotClass(clause.risk)}`}
            />
          )
        })}
      </div>
    </div>
  )
}

function RefractivePrism({
  motionRef,
  reducedMotion,
}: {
  motionRef: MutableRefObject<MotionState>
  reducedMotion: boolean
}) {
  const outerRef = useRef<THREE.Mesh>(null)
  const coreRef = useRef<THREE.Mesh>(null)
  const groupRef = useRef<THREE.Group>(null)
  const materialRef = useRef<ComponentRef<typeof MeshTransmissionMaterial>>(null)

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    if (materialRef.current) {
      const boost = reducedMotion ? 0 : motionRef.current.velocityEnergy
      materialRef.current.chromaticAberration =
        BASE_CHROMATIC_ABERRATION + boost * 0.16
      materialRef.current.distortion = BASE_DISTORTION + boost * 0.12
    }

    if (reducedMotion) {
      return
    }

    if (outerRef.current) {
      outerRef.current.rotation.y +=
        dt * (0.16 + motionRef.current.velocityEnergy * 0.45)
      outerRef.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.35) * 0.12 + 0.18
    }

    if (coreRef.current) {
      coreRef.current.rotation.y -= dt * 0.24
      coreRef.current.rotation.z += dt * 0.1
    }

    if (groupRef.current) {
      groupRef.current.position.y =
        Math.sin(state.clock.elapsedTime * 0.55) * 0.07
    }
  })

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <mesh ref={outerRef} scale={[0.92, 1.24, 0.92]}>
        <icosahedronGeometry args={[1.28, 0]} />
        <MeshTransmissionMaterial
          ref={materialRef}
          transmission={0.94}
          ior={1.48}
          thickness={1.6}
          chromaticAberration={BASE_CHROMATIC_ABERRATION}
          roughness={0.06}
          clearcoat={0.9}
          clearcoatRoughness={0.08}
          anisotropy={0.14}
          distortion={BASE_DISTORTION}
          distortionScale={0.18}
          temporalDistortion={0.06}
          samples={6}
          resolution={512}
          background={TRANSMISSION_BG}
          color="#ffffff"
          attenuationColor="#ede9fe"
          attenuationDistance={3.4}
        />
      </mesh>

      <mesh ref={coreRef} scale={[0.88, 1.15, 0.88]}>
        <octahedronGeometry args={[0.52, 0]} />
        <meshStandardMaterial
          color="#7C3AED"
          wireframe
          transparent
          opacity={0.24}
        />
      </mesh>
    </group>
  )
}

interface ShardDescriptor {
  id: string
  risk: RiskLevel
  position: [number, number, number]
  rotation: [number, number, number]
  phase: number
  spinSpeed: number
}

function ClauseShard({
  shard,
  helixRef,
  isFocused,
  reducedMotion,
}: {
  shard: ShardDescriptor
  helixRef: MutableRefObject<THREE.Group | null>
  isFocused: boolean
  reducedMotion: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const spinRef = useRef<THREE.Group>(null)

  const scratch = useMemo(
    () => ({
      restPos: new THREE.Vector3(...shard.position),
      restQuat: new THREE.Quaternion().setFromEuler(
        new THREE.Euler(...shard.rotation),
      ),
      worldTarget: new THREE.Vector3(),
      localTarget: new THREE.Vector3(),
      cameraLocal: new THREE.Vector3(),
      lookMatrix: new THREE.Matrix4(),
      targetQuat: new THREE.Quaternion(),
      up: new THREE.Vector3(0, 1, 0),
    }),
    [shard.position, shard.rotation],
  )

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)
    const damp = 1 - Math.exp(-7 * dt)

    if (groupRef.current) {
      const targetScale = isFocused ? 1.42 : 1
      const nextScale = THREE.MathUtils.lerp(
        groupRef.current.scale.x,
        targetScale,
        damp,
      )
      groupRef.current.scale.setScalar(nextScale)

      if (isFocused && helixRef.current) {
        const camDist = state.camera.position.length()
        const pullRadius = Math.max(1.68, camDist - 1.9)
        scratch.worldTarget
          .copy(state.camera.position)
          .normalize()
          .multiplyScalar(pullRadius)

        scratch.localTarget.copy(scratch.worldTarget)
        helixRef.current.worldToLocal(scratch.localTarget)
        groupRef.current.position.lerp(scratch.localTarget, damp)

        scratch.cameraLocal.copy(state.camera.position)
        helixRef.current.worldToLocal(scratch.cameraLocal)

        scratch.lookMatrix.lookAt(
          scratch.cameraLocal,
          scratch.localTarget,
          scratch.up,
        )
        scratch.targetQuat.setFromRotationMatrix(scratch.lookMatrix)
        groupRef.current.quaternion.slerp(scratch.targetQuat, damp)
      } else {
        const bob = reducedMotion
          ? 0
          : Math.sin(state.clock.elapsedTime * 0.95 + shard.phase) * 0.08
        scratch.localTarget.set(
          scratch.restPos.x,
          scratch.restPos.y + bob,
          scratch.restPos.z,
        )
        groupRef.current.position.lerp(scratch.localTarget, damp)
        groupRef.current.quaternion.slerp(scratch.restQuat, damp)
      }
    }

    if (spinRef.current && !reducedMotion) {
      if (isFocused) {
        spinRef.current.rotation.x = THREE.MathUtils.lerp(
          spinRef.current.rotation.x,
          0.12,
          damp,
        )
        spinRef.current.rotation.y += dt * 0.35
      } else {
        spinRef.current.rotation.x = THREE.MathUtils.lerp(
          spinRef.current.rotation.x,
          0,
          damp,
        )
        spinRef.current.rotation.y += dt * shard.spinSpeed
      }
    }
  })

  if (shard.risk === 'high') {
    return (
      <group
        ref={groupRef}
        position={shard.position}
        rotation={shard.rotation}
      >
        <group ref={spinRef}>
          <mesh scale={[0.56, 1.95, 0.56]}>
            <octahedronGeometry args={[0.24, 0]} />
            <meshPhysicalMaterial
              color="#7C3AED"
              emissive="#7C3AED"
              emissiveIntensity={isFocused ? 0.38 : 0.24}
              roughness={0.12}
              metalness={0.08}
              transmission={0.54}
              thickness={0.9}
              ior={1.54}
              clearcoat={1}
              clearcoatRoughness={0.06}
              transparent
              opacity={0.92}
            />
          </mesh>
          <mesh scale={[0.42, 1.45, 0.42]}>
            <octahedronGeometry args={[0.12, 0]} />
            <meshStandardMaterial
              color="#DDD6FE"
              emissive="#7C3AED"
              emissiveIntensity={isFocused ? 2.4 : 1.85}
              toneMapped={false}
            />
          </mesh>
        </group>
      </group>
    )
  }

  if (shard.risk === 'medium') {
    return (
      <group
        ref={groupRef}
        position={shard.position}
        rotation={shard.rotation}
      >
        <group ref={spinRef}>
          <mesh rotation={[0.18, 0.4, 0.1]}>
            <cylinderGeometry args={[0.15, 0.17, 0.46, 3, 1]} />
            <meshPhysicalMaterial
              color="#D97706"
              emissive="#D97706"
              emissiveIntensity={isFocused ? 0.42 : 0.26}
              roughness={0.16}
              metalness={0.06}
              transmission={0.56}
              thickness={0.85}
              ior={1.48}
              clearcoat={0.9}
              clearcoatRoughness={0.1}
              transparent
              opacity={0.9}
            />
          </mesh>
        </group>
      </group>
    )
  }

  return (
    <group ref={groupRef} position={shard.position} rotation={shard.rotation}>
      <group ref={spinRef}>
        <mesh>
          <boxGeometry args={[0.3, 0.4, 0.052]} />
          <meshPhysicalMaterial
            color="#FFFFFF"
            roughness={0.34}
            metalness={0.02}
            transmission={0.78}
            thickness={0.45}
            ior={1.45}
            clearcoat={0.5}
            clearcoatRoughness={0.28}
            transparent
            opacity={0.86}
          />
        </mesh>
      </group>
    </group>
  )
}

function ClauseShardHelix({
  clauses,
  activeClauseId,
  motionRef,
  reducedMotion,
}: {
  clauses: AnalyzedClause[]
  activeClauseId?: string | null
  motionRef: MutableRefObject<MotionState>
  reducedMotion: boolean
}) {
  const helixRef = useRef<THREE.Group>(null)

  const shards = useMemo<ShardDescriptor[]>(() => {
    const count = clauses.length
    if (count === 0) {
      return []
    }

    return clauses.map((clause, index) => {
      const t = count > 1 ? index / (count - 1) : 0.5
      const angle = (index / count) * Math.PI * 2
      const radius = 2.48 + (index % 2) * 0.22
      const helixWave = Math.sin(angle * 2) * 0.34
      const helixDrift = (t - 0.5) * 0.72
      const x = Math.cos(angle) * radius
      const z = Math.sin(angle) * radius
      const y = helixWave + helixDrift

      return {
        id: clause.id,
        risk: clause.risk,
        position: [x, y, z],
        rotation: [
          0.16 * Math.cos(angle),
          -angle + Math.PI / 2,
          0.14 * Math.sin(angle),
        ],
        phase: index * 0.85,
        spinSpeed:
          clause.risk === 'high' ? 0.42 : clause.risk === 'medium' ? 0.28 : 0.16,
      }
    })
  }, [clauses])

  useFrame((_, delta) => {
    if (reducedMotion || !helixRef.current) {
      return
    }
    const dt = Math.min(delta, 0.05)
    helixRef.current.rotation.y +=
      dt * (0.14 + motionRef.current.velocityEnergy * 0.32)
  })

  if (shards.length === 0) {
    return null
  }

  return (
    <group ref={helixRef} rotation={[0.28, 0, -0.18]}>
      {shards.map((shard) => (
        <ClauseShard
          key={shard.id}
          shard={shard}
          helixRef={helixRef}
          isFocused={activeClauseId === shard.id}
          reducedMotion={reducedMotion}
        />
      ))}
    </group>
  )
}

function SceneRig({
  clauses,
  activeClauseId,
  motionRef,
  reducedMotion,
}: {
  clauses: AnalyzedClause[]
  activeClauseId?: string | null
  motionRef: MutableRefObject<MotionState>
  reducedMotion: boolean
}) {
  const rigRef = useRef<THREE.Group>(null)
  const lookTarget = useMemo(() => new THREE.Vector3(), [])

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
    motion.velocityEnergy *= Math.exp(-4.2 * dt)

    const s = reducedMotion ? 0 : motion.smoothScroll
    const mx = reducedMotion ? 0 : motion.smoothMouseX
    const my = reducedMotion ? 0 : motion.smoothMouseY

    const theta = s * Math.PI * 1.45
    const sweepRadius = 6.8 - Math.sin(s * Math.PI) * 3.15 - s * 0.95

    const camX = Math.sin(theta) * sweepRadius * 0.72 + mx * 0.55
    const camY =
      0.32 - s * 0.58 + Math.sin(s * Math.PI * 2) * 0.48 + my * 0.36
    const camZ = Math.cos(theta) * sweepRadius

    state.camera.position.set(camX, camY, camZ)
    lookTarget.set(mx * 0.22, my * 0.18, 0)
    state.camera.lookAt(lookTarget)

    if (rigRef.current) {
      rigRef.current.rotation.y = mx * 0.22
      rigRef.current.rotation.x = -my * 0.16
    }
  })

  return (
    <group ref={rigRef}>
      <RefractivePrism motionRef={motionRef} reducedMotion={reducedMotion} />
      <ClauseShardHelix
        clauses={clauses}
        activeClauseId={activeClauseId}
        motionRef={motionRef}
        reducedMotion={reducedMotion}
      />
    </group>
  )
}

function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.48} />
      <directionalLight position={[5, 6, 4]} intensity={1.15} color="#ffffff" />
      <directionalLight
        position={[-6, 3, -4]}
        intensity={1.35}
        color="#c4b5fd"
      />
      <directionalLight
        position={[4, -4, -5]}
        intensity={0.85}
        color="#e0e7ff"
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
          <Lightformer
            form="ring"
            intensity={0.9}
            color="#ddd6fe"
            position={[0, -5, 0]}
            rotation={[Math.PI / 2, 0, 0]}
            scale={6}
          />
        </group>
      </Environment>
    </>
  )
}

export function PrismCanvas({ audit, activeClauseId }: PrismCanvasProps) {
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
    velocityEnergy: 0,
    lastPointerX: 0,
    lastPointerY: 0,
    lastPointerTime: 0,
    pointerInitialized: false,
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

      const motion = motionRef.current
      const width = window.innerWidth || 1
      const height = window.innerHeight || 1

      motion.targetMouseX = (event.clientX / width) * 2 - 1
      motion.targetMouseY = -((event.clientY / height) * 2 - 1)

      const now = performance.now()
      if (motion.pointerInitialized) {
        const dt = Math.max(8, now - motion.lastPointerTime)
        const dx = (event.clientX - motion.lastPointerX) / width
        const dy = (event.clientY - motion.lastPointerY) / height
        const speed = Math.hypot(dx, dy) / (dt / 1000)
        const impulse = Math.min(1, speed / 3.2)
        motion.velocityEnergy = Math.min(
          1.2,
          Math.max(motion.velocityEnergy, impulse),
        )
      } else {
        motion.pointerInitialized = true
      }

      motion.lastPointerX = event.clientX
      motion.lastPointerY = event.clientY
      motion.lastPointerTime = now
    }

    const trigger = ScrollTrigger.create({
      trigger: document.documentElement,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        const motion = motionRef.current
        motion.targetScroll = self.progress
        const scrollVel = Math.min(1, Math.abs(self.getVelocity()) / 2400)
        motion.velocityEnergy = Math.min(
          1.2,
          Math.max(motion.velocityEnergy, scrollVel),
        )
      },
    })

    window.addEventListener('pointermove', onPointerMove, { passive: true })

    return () => {
      trigger.kill()
      window.removeEventListener('pointermove', onPointerMove)
      mediaQuery.removeEventListener('change', onChange)
    }
  }, [])

  const clauses = audit?.clauses ?? []

  useEffect(() => {
    ScrollTrigger.refresh()
  }, [audit?.id, clauses.length])

  if (!webglReady || contextLost) {
    return (
      <PrismFallback clauses={clauses} activeClauseId={activeClauseId} />
    )
  }

  return (
    <CanvasErrorBoundary
      fallback={
        <PrismFallback clauses={clauses} activeClauseId={activeClauseId} />
      }
    >
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
      >
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0.32, 6.8], fov: 40 }}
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
          <fog attach="fog" args={[FOG_COLOR, 7.5, 17]} />
          <StudioLighting />
          <SceneRig
            clauses={clauses}
            activeClauseId={activeClauseId}
            motionRef={motionRef}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  )
}

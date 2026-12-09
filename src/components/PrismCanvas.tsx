import { Environment, Lightformer, MeshTransmissionMaterial } from '@react-three/drei'
import { Canvas, useFrame } from '@react-three/fiber'
import { Component, type ReactNode, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

const FOG_COLOR = '#F7F7F9'
const TRANSMISSION_BG = new THREE.Color(FOG_COLOR)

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

function PrismFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] flex items-center justify-center overflow-hidden"
    >
      <div className="relative flex h-80 w-80 items-center justify-center">
        <div className="absolute h-64 w-64 rounded-full bg-[#7C3AED]/[0.06] blur-3xl" />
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
      </div>
    </div>
  )
}

function RefractivePrism({ reducedMotion }: { reducedMotion: boolean }) {
  const outerRef = useRef<THREE.Mesh>(null)
  const coreRef = useRef<THREE.Mesh>(null)
  const groupRef = useRef<THREE.Group>(null)

  useFrame((state, delta) => {
    if (reducedMotion) {
      return
    }

    const dt = Math.min(delta, 0.05)

    if (outerRef.current) {
      outerRef.current.rotation.y += dt * 0.16
      outerRef.current.rotation.x =
        Math.sin(state.clock.elapsedTime * 0.35) * 0.12 + 0.18
    }

    if (coreRef.current) {
      coreRef.current.rotation.y -= dt * 0.24
      coreRef.current.rotation.z += dt * 0.1
    }

    if (groupRef.current) {
      groupRef.current.position.y =
        Math.sin(state.clock.elapsedTime * 0.55) * 0.08
    }
  })

  return (
    <group ref={groupRef} position={[0, 0, 0]}>
      <mesh ref={outerRef} scale={[0.96, 1.28, 0.96]}>
        <icosahedronGeometry args={[1.38, 0]} />
        <MeshTransmissionMaterial
          transmission={0.94}
          ior={1.48}
          thickness={1.6}
          chromaticAberration={0.04}
          roughness={0.06}
          clearcoat={0.9}
          clearcoatRoughness={0.08}
          anisotropy={0.14}
          distortion={0.06}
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

      <mesh ref={coreRef} scale={[0.9, 1.18, 0.9]}>
        <octahedronGeometry args={[0.56, 0]} />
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

function StudioLighting() {
  return (
    <>
      <ambientLight intensity={0.45} />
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

export function PrismCanvas() {
  const [webglReady] = useState(() => checkWebGLSupport())
  const [contextLost, setContextLost] = useState(false)
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  )

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = (event: MediaQueryListEvent) => {
      setReducedMotion(event.matches)
    }
    mediaQuery.addEventListener('change', onChange)

    return () => {
      mediaQuery.removeEventListener('change', onChange)
    }
  }, [])

  if (!webglReady || contextLost) {
    return <PrismFallback />
  }

  return (
    <CanvasErrorBoundary fallback={<PrismFallback />}>
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1]"
      >
        <Canvas
          dpr={[1, 2]}
          camera={{ position: [0, 0, 5.4], fov: 38 }}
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
          <fog attach="fog" args={[FOG_COLOR, 6.5, 16]} />
          <StudioLighting />
          <RefractivePrism reducedMotion={reducedMotion} />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  )
}

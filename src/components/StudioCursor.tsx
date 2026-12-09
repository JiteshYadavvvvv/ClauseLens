import { useEffect, useRef, useState } from 'react'

const POSITION_STIFFNESS = 420
const POSITION_DAMPING = 34
const SCALE_STIFFNESS = 320
const SCALE_DAMPING = 24

export function StudioCursor() {
  const ringRef = useRef<HTMLDivElement>(null)
  const [isFinePointer, setIsFinePointer] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const [isActive, setIsActive] = useState(false)

  useEffect(() => {
    const mediaQuery = window.matchMedia('(hover: hover) and (pointer: fine)')

    const updatePointerCapability = () => {
      setIsFinePointer(mediaQuery.matches)
      if (!mediaQuery.matches) {
        setIsVisible(false)
        setIsActive(false)
      }
    }

    updatePointerCapability()
    mediaQuery.addEventListener('change', updatePointerCapability)

    return () => {
      mediaQuery.removeEventListener('change', updatePointerCapability)
    }
  }, [])

  const targetRef = useRef({ x: 0, y: 0, scale: 1 })
  const stateRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    scale: 1,
    vScale: 0,
    initialized: false,
  })

  useEffect(() => {
    targetRef.current.scale = isActive ? 1.85 : 1
  }, [isActive])

  useEffect(() => {
    if (!isFinePointer) {
      return
    }

    const updateHoverState = (target: EventTarget | null) => {
      const element = target instanceof Element ? target : null
      setIsActive(element !== null && element.closest('[data-cursor="active"]') !== null)
    }

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        setIsVisible(false)
        setIsActive(false)
        return
      }

      targetRef.current.x = event.clientX
      targetRef.current.y = event.clientY

      if (!stateRef.current.initialized) {
        stateRef.current.x = event.clientX
        stateRef.current.y = event.clientY
        stateRef.current.initialized = true
      }

      setIsVisible(true)
      updateHoverState(event.target)
    }

    const onPointerOver = (event: PointerEvent) => {
      if (event.pointerType === 'touch') {
        return
      }
      updateHoverState(event.target)
    }

    const onPointerLeave = () => {
      setIsVisible(false)
      setIsActive(false)
    }

    window.addEventListener('pointermove', onPointerMove, { passive: true })
    window.addEventListener('pointerover', onPointerOver, { passive: true })
    document.documentElement.addEventListener('mouseleave', onPointerLeave)
    window.addEventListener('blur', onPointerLeave)

    let rafId = 0
    let lastTime = performance.now()

    const tick = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05)
      lastTime = now

      const state = stateRef.current
      const target = targetRef.current

      const ax = (target.x - state.x) * POSITION_STIFFNESS - state.vx * POSITION_DAMPING
      const ay = (target.y - state.y) * POSITION_STIFFNESS - state.vy * POSITION_DAMPING
      state.vx += ax * dt
      state.vy += ay * dt
      state.x += state.vx * dt
      state.y += state.vy * dt

      const aScale = (target.scale - state.scale) * SCALE_STIFFNESS - state.vScale * SCALE_DAMPING
      state.vScale += aScale * dt
      state.scale += state.vScale * dt

      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${state.x}px, ${state.y}px, 0) translate(-50%, -50%) scale(${state.scale})`
      }

      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)

    return () => {
      window.cancelAnimationFrame(rafId)
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerover', onPointerOver)
      document.documentElement.removeEventListener('mouseleave', onPointerLeave)
      window.removeEventListener('blur', onPointerLeave)
    }
  }, [isFinePointer])

  if (!isFinePointer) {
    return null
  }

  return (
    <div
      ref={ringRef}
      aria-hidden="true"
      className={`pointer-events-none fixed top-0 left-0 z-50 h-7 w-7 rounded-full border-[1.5px] will-change-transform transition-[border-color,background-color,opacity] duration-200 print:hidden ${
        isVisible ? 'opacity-100' : 'opacity-0'
      } ${
        isActive
          ? 'border-[#7C3AED] bg-[#7C3AED]/10'
          : 'border-ink/45 bg-transparent'
      }`}
    />
  )
}


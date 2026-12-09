import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis, { type LenisOptions } from 'lenis'
import 'lenis/dist/lenis.css'

gsap.registerPlugin(ScrollTrigger)

export type ScrollController = {
  lenis: Lenis
  destroy: () => void
}

export function initScroll(options?: LenisOptions): ScrollController {
  const lenis = new Lenis({
    autoRaf: false,
    ...options,
  })

  const unsubscribeScroll = lenis.on('scroll', ScrollTrigger.update)

  const onTick = (time: number) => {
    lenis.raf(time * 1000)
  }

  gsap.ticker.add(onTick)
  gsap.ticker.lagSmoothing(0)

  return {
    lenis,
    destroy: () => {
      unsubscribeScroll()
      gsap.ticker.remove(onTick)
      lenis.destroy()
    },
  }
}


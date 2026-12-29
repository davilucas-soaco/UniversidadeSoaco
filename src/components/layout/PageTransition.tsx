import { useLayoutEffect, useState } from 'react'
import { useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'

const PAGE_SPRING = { type: 'spring', bounce: 0, duration: 0.34 } as const

/** Mantém a tela que está saindo montada até o fim da transição. */
function FrozenOutlet() {
  const outlet = useOutlet()
  const [page] = useState(outlet)
  return page
}

export function PageTransition() {
  const { pathname } = useLocation()
  const reduceMotion = useReducedMotion()

  useLayoutEffect(() => {
    const panel = document.querySelector('[data-soaco-scroll]')
    if (panel instanceof HTMLElement) panel.scrollTop = 0
  }, [pathname])

  return (
    <div className="relative" data-page-transition>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.div
          key={pathname}
          data-page-panel
          className="w-full"
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduceMotion ? { opacity: 0, pointerEvents: 'none' } : { opacity: 0, y: -8, pointerEvents: 'none' }}
          transition={reduceMotion ? { duration: 0.16 } : PAGE_SPRING}
        >
          <FrozenOutlet />
        </motion.div>
      </AnimatePresence>
    </div>
  )
}

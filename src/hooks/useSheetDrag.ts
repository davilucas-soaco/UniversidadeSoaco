import { useRef, type PointerEvent as ReactPointerEvent } from 'react'
import { project, rubberband } from '@/lib/physics'

const HISTORY = 5
const SHEET_QUERY = '(max-width: 639px)'

type Drag = { startY: number; points: { t: number; y: number }[] }

/**
 * Arrastar para baixo fecha o painel que sobe da base (modal no celular). O painel acompanha o dedo
 * e, ao soltar, a transição do CSS continua do ponto em que ele está.
 */
export function useSheetDrag(onClose: () => void) {
  const panelRef = useRef<HTMLDivElement>(null)
  const drag = useRef<Drag | null>(null)

  const onPointerDown = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (!window.matchMedia(SHEET_QUERY).matches) return
    if ((event.target as HTMLElement).closest('button')) return
    drag.current = { startY: event.clientY, points: [{ t: performance.now(), y: event.clientY }] }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const panel = panelRef.current
    if (!drag.current || !panel) return
    const delta = event.clientY - drag.current.startY
    const offset = delta > 0 ? delta : -rubberband(-delta, panel.offsetHeight, 0.2)
    drag.current.points.push({ t: performance.now(), y: event.clientY })
    if (drag.current.points.length > HISTORY) drag.current.points.shift()
    panel.style.transition = 'none'
    panel.style.transform = `translate3d(0, ${offset}px, 0)`
  }

  const onPointerUp = (event: ReactPointerEvent<HTMLElement>) => {
    const panel = panelRef.current
    const current = drag.current
    drag.current = null
    if (!current || !panel) return
    const first = current.points[0]
    const last = current.points[current.points.length - 1]
    const velocity = ((last.y - first.y) / Math.max(last.t - first.t, 16)) * 1000
    const offset = last.y - current.startY
    panel.style.transition = ''
    panel.style.transform = ''
    const cancelled = event.type === 'pointercancel'
    if (!cancelled && offset > 8 && offset + project(velocity) > panel.offsetHeight * 0.45) onClose()
  }

  return { panelRef, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } }
}

import { useCallback, useEffect, useState, type RefObject } from 'react'

const IMMERSIVE_CLASS = 'soaco-immersive'

type LockableOrientation = ScreenOrientation & { lock?: (orientation: 'landscape') => Promise<void> }

/**
 * Tela cheia de um elemento. Onde o navegador não oferece a API (iPhone), o elemento ocupa a janela
 * inteira e o cabeçalho e a navegação somem (`fallback`).
 */
export function useFullscreen<T extends HTMLElement>(ref: RefObject<T | null>, { landscape = false } = {}) {
  const [native, setNative] = useState(false)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const onChange = () => setNative(Boolean(ref.current) && document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [ref])

  useEffect(() => {
    if (!fallback) return
    const root = document.documentElement
    root.classList.add(IMMERSIVE_CLASS)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFallback(false)
    }
    document.addEventListener('keydown', onKey)
    return () => {
      root.classList.remove(IMMERSIVE_CLASS)
      document.removeEventListener('keydown', onKey)
    }
  }, [fallback])

  const enter = useCallback(() => {
    const node = ref.current
    if (!node || document.fullscreenElement === node) return
    if (!document.fullscreenEnabled || typeof node.requestFullscreen !== 'function') {
      setFallback(true)
      return
    }
    node
      .requestFullscreen()
      .then(() => {
        if (!landscape) return
        // Só o Android deixa travar a orientação; nos demais o usuário gira o aparelho.
        const orientation = window.screen.orientation as LockableOrientation | undefined
        return orientation?.lock?.('landscape').catch(() => undefined)
      })
      .catch(() => setFallback(true))
  }, [landscape, ref])

  const exit = useCallback(() => {
    if (ref.current && document.fullscreenElement === ref.current) void document.exitFullscreen()
    setFallback(false)
  }, [ref])

  const active = native || fallback
  const toggle = useCallback(() => (active ? exit() : enter()), [active, enter, exit])

  return { active, fallback, enter, exit, toggle }
}

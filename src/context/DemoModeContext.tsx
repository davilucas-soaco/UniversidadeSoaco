/** Dados fictícios ficam desligados: dashboard e cursos vêm sempre do banco. */
import { createContext, useContext, useMemo, type ReactNode } from 'react'

type DemoModeContextValue = {
  enabled: boolean
  toggle: () => void
}

const DemoModeContext = createContext<DemoModeContextValue | null>(null)

export function DemoModeProvider({ children }: { children: ReactNode }) {
  const value = useMemo(() => ({ enabled: false, toggle: () => {} }), [])
  return <DemoModeContext.Provider value={value}>{children}</DemoModeContext.Provider>
}

export function useDemoMode() {
  const context = useContext(DemoModeContext)
  if (!context) {
    throw new Error('useDemoMode deve ser usado dentro de DemoModeProvider.')
  }
  return context
}

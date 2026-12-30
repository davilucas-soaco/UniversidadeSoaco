import { Menu } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { adminNav, collaboratorNav, isNavItemActive, navForRole } from '@/data/navigation'
import { useSessionUser } from '@/context/AuthContext'
import { useLayout } from '@/context/LayoutContext'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/types'
import { navIcons } from './navIcons'

/** Rótulos curtos: na barra cada item tem cerca de um quinto da largura do celular. */
const shortLabels: Record<string, string> = {
  '/': 'Início',
  '/conteudos': 'Cursos',
  '/admin/conteudos': 'Gestão',
}

const tourIds: Record<string, string> = {
  '/conteudos': 'tour-mobile-contents',
}

const PINNED_ADMIN = ['/admin/conteudos', '/admin/indicadores']
const profileItem: NavItem = { to: '/perfil', label: 'Perfil', icon: 'profile' }

/** Navegação principal no celular e no tablet; o que não cabe na barra abre pelo Menu. */
export function MobileNav() {
  const { role } = useSessionUser()
  const { mobileOpen, openMobile } = useLayout()
  const { pathname, search } = useLocation()

  const management = navForRole(adminNav, role)
  const pinned = management.filter((item) => PINNED_ADMIN.includes(item.to))
  const items = management.length > 0 ? [...collaboratorNav, ...pinned] : [...collaboratorNav, profileItem]
  const activeInMenu = management.some(
    (item) => !PINNED_ADMIN.includes(item.to) && isNavItemActive(item.to, pathname, search),
  )

  return (
    <nav id="tour-mobile-nav" aria-label="Navegação principal" className="soaco-mobile-nav">
      {items.map((item) => {
        const Icon = navIcons[item.icon] ?? navIcons.dashboard
        const active = isNavItemActive(item.to, pathname, search)
        return (
          <Link
            key={item.to}
            id={tourIds[item.to]}
            to={item.to}
            aria-current={active ? 'page' : undefined}
            className={cn('soaco-mobile-nav-item', active && 'is-active')}
          >
            <Icon size={22} strokeWidth={active ? 2.1 : 1.8} aria-hidden />
            <span>{shortLabels[item.to] ?? item.label}</span>
          </Link>
        )
      })}
      {management.length > 0 ? (
        <button
          type="button"
          onClick={openMobile}
          aria-haspopup="menu"
          aria-expanded={mobileOpen}
          className={cn('soaco-mobile-nav-item', activeInMenu && 'is-active')}
        >
          <Menu size={22} strokeWidth={activeInMenu ? 2.1 : 1.8} aria-hidden />
          <span>Menu</span>
        </button>
      ) : null}
    </nav>
  )
}

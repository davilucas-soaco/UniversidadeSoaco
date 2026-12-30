import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import introJs from 'intro.js'
import 'intro.js/introjs.css'
import { hasSeenTour, markTourSeen, tourForPath, type OnboardingStep, type TourPosition } from '@/data/onboarding'
import { useLayout } from '@/context/LayoutContext'
import { useOnboarding } from '@/context/OnboardingContext'

function isMobileViewport() {
  return window.innerWidth < 1024
}

/** No celular o balão fica fixo na base da tela (index.css), sem depender do alvo. */
function hasDockedTooltip() {
  return window.innerWidth < 640
}

/** Troca o passo pela versão de celular quando o alvo do desktop não está à vista. */
function stepForViewport(step: OnboardingStep): OnboardingStep {
  if (!isMobileViewport()) return step
  const target = document.querySelector(step.element)
  const adapted = step.mobile && !(target && isElementVisible(target)) ? { ...step, ...step.mobile } : step
  return {
    ...adapted,
    description: adapted.description
      .replaceAll('Clique', 'Toque')
      .replaceAll('clique', 'toque')
      .replaceAll('clicando', 'tocando'),
  }
}

const BLUR_LAYER_ID = 'soaco-tour-blur'
const BLUR_SIDES = ['top', 'right', 'bottom', 'left'] as const

function mountTourChrome() {
  document.documentElement.classList.add('soaco-touring')
  document.body.classList.add('soaco-touring')
  if (document.getElementById(BLUR_LAYER_ID)) return
  const layer = document.createElement('div')
  layer.id = BLUR_LAYER_ID
  layer.setAttribute('aria-hidden', 'true')
  for (const side of BLUR_SIDES) {
    const panel = document.createElement('div')
    panel.dataset.side = side
    layer.appendChild(panel)
  }
  document.body.appendChild(layer)
}

function unmountTourChrome() {
  document.documentElement.classList.remove('soaco-touring')
  document.body.classList.remove('soaco-touring', 'soaco-tour-aside-focus', 'soaco-tour-header-focus')
  document.getElementById(BLUR_LAYER_ID)?.remove()
}

function syncFocusClass(target: Element | null) {
  document.body.classList.toggle('soaco-tour-aside-focus', Boolean(target?.closest('aside')))
  document.body.classList.toggle('soaco-tour-header-focus', Boolean(target?.closest('header')))
}

function decorateTooltip(current: number, total: number) {
  const tooltip = document.querySelector('.soaco-tour')
  if (!(tooltip instanceof HTMLElement)) return

  let meta = tooltip.querySelector('.soaco-tour-step')
  if (!(meta instanceof HTMLElement)) {
    meta = document.createElement('p')
    meta.className = 'soaco-tour-step'
    const progress = tooltip.querySelector('.introjs-progress')
    if (progress) progress.insertAdjacentElement('afterend', meta)
    else tooltip.querySelector('.introjs-tooltiptext')?.insertAdjacentElement('beforebegin', meta)
  }

  meta.textContent = `Passo ${current} de ${total}`
}

function updateBlurHole() {
  const layer = document.getElementById(BLUR_LAYER_ID)
  if (!(layer instanceof HTMLElement)) return

  const helper = document.querySelector('.introjs-helperLayer')
  const panels = {
    top: layer.querySelector<HTMLElement>('[data-side="top"]'),
    right: layer.querySelector<HTMLElement>('[data-side="right"]'),
    bottom: layer.querySelector<HTMLElement>('[data-side="bottom"]'),
    left: layer.querySelector<HTMLElement>('[data-side="left"]'),
  }

  if (!(helper instanceof HTMLElement) || !panels.top || !panels.right || !panels.bottom || !panels.left) {
    return
  }

  const rect = helper.getBoundingClientRect()
  const top = Math.max(0, rect.top)
  const left = Math.max(0, rect.left)
  const right = Math.max(0, window.innerWidth - rect.right)
  const bottom = Math.max(0, window.innerHeight - rect.bottom)
  const height = Math.max(0, rect.height)

  panels.top.style.inset = `0 0 auto 0`
  panels.top.style.height = `${top}px`

  panels.bottom.style.inset = `auto 0 0 0`
  panels.bottom.style.height = `${bottom}px`

  panels.left.style.inset = `${top}px auto auto 0`
  panels.left.style.width = `${left}px`
  panels.left.style.height = `${height}px`

  panels.right.style.inset = `${top}px 0 auto auto`
  panels.right.style.width = `${right}px`
  panels.right.style.height = `${height}px`
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms)
  })
}

function scrollingRoot() {
  const panel = document.querySelector('[data-soaco-scroll]')
  if (panel instanceof HTMLElement) return panel
  return (document.scrollingElement ?? document.documentElement) as HTMLElement
}

function headerOffset() {
  const header = document.querySelector('header')
  if (header instanceof HTMLElement) return header.getBoundingClientRect().bottom + 12
  return 88
}

function isFixedTourTarget(target: Element) {
  return Boolean(target.closest('aside, header, .soaco-mobile-nav'))
}

function clampScroll(top: number) {
  const scroller = scrollingRoot()
  const max = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  return Math.min(max, Math.max(0, top))
}

function applyScrollTop(top: number, smooth: boolean) {
  const y = clampScroll(top)
  const behavior = smooth ? 'smooth' : 'auto'
  scrollingRoot().scrollTo({ top: y, behavior })
}

function waitForScrollEnd(timeout = 700) {
  const scroller = scrollingRoot()
  return new Promise<void>((resolve) => {
    let last = scroller.scrollTop
    let stable = 0
    const started = performance.now()

    const tick = () => {
      const current = scroller.scrollTop
      stable = current === last ? stable + 1 : 0
      last = current
      if (stable >= 4 || performance.now() - started > timeout) {
        resolve()
        return
      }
      window.requestAnimationFrame(tick)
    }

    window.requestAnimationFrame(tick)
  })
}

/** Espaço acima do alvo quando o balão abre em cima dele (altura do balão + respiro). */
function roomAboveFor(position: TourPosition | undefined) {
  if (position !== 'top' || hasDockedTooltip()) return 0
  const tooltip = document.querySelector('.soaco-tour')
  const height = tooltip instanceof HTMLElement ? tooltip.offsetHeight : 0
  return Math.max(height, 220) + 32
}

function desiredScrollForTarget(target: HTMLElement, roomAbove: number) {
  const scroller = scrollingRoot()
  return clampScroll(scroller.scrollTop + (target.getBoundingClientRect().top - headerOffset() - roomAbove))
}

async function scrollTargetIntoPlace(target: HTMLElement, smooth: boolean, roomAbove: number) {
  if (isFixedTourTarget(target)) return
  const next = desiredScrollForTarget(target, roomAbove)
  if (Math.abs(scrollingRoot().scrollTop - next) < 3) return
  applyScrollTop(next, smooth)
  await (smooth ? waitForScrollEnd() : wait(32))
}

async function revealTourStep(target: HTMLElement, refresh: () => void, roomAbove: number) {
  if (isFixedTourTarget(target)) {
    refresh()
    return
  }

  await scrollTargetIntoPlace(target, true, roomAbove)
  refresh()
  await wait(48)

  const tooltip = document.querySelector('.soaco-tour')
  if (!(tooltip instanceof HTMLElement)) return

  const minTop = headerOffset()
  const maxBottom = window.innerHeight - 16
  const targetRect = target.getBoundingClientRect()
  const tooltipRect = tooltip.getBoundingClientRect()
  const scroller = scrollingRoot()

  if (targetRect.top < minTop - 3) {
    applyScrollTop(scroller.scrollTop + (targetRect.top - minTop), true)
    await waitForScrollEnd()
    refresh()
    return
  }

  const overflowBottom = tooltipRect.bottom - maxBottom
  const roomAboveTarget = targetRect.top - minTop
  if (overflowBottom > 6 && roomAboveTarget > 6) {
    applyScrollTop(scroller.scrollTop + Math.min(overflowBottom, roomAboveTarget), true)
    await waitForScrollEnd()
    refresh()
  }
}

function waitForElement(selector: string, timeout = 2500) {
  return new Promise<Element | null>((resolve) => {
    const existing = document.querySelector(selector)
    if (existing) {
      resolve(existing)
      return
    }

    const observer = new MutationObserver(() => {
      const found = document.querySelector(selector)
      if (found) {
        observer.disconnect()
        window.clearTimeout(timer)
        resolve(found)
      }
    })

    observer.observe(document.body, { childList: true, subtree: true })

    const timer = window.setTimeout(() => {
      observer.disconnect()
      resolve(document.querySelector(selector))
    }, timeout)
  })
}

function isElementVisible(element: Element) {
  const style = window.getComputedStyle(element)
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false
  const rect = element.getBoundingClientRect()
  // A gaveta fechada continua no documento, só que fora da tela.
  return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.left < window.innerWidth
}

export function OnboardingTour() {
  const { token } = useOnboarding()
  const { closeMobile } = useLayout()
  const { pathname } = useLocation()
  // Cada pedido manual (token) roda uma única vez; trocar de tela não o reabre.
  const handledToken = useRef(0)

  useEffect(() => {
    const definition = tourForPath(pathname)
    const manual = token !== 0 && handledToken.current !== token
    if (!manual && hasSeenTour(definition.id)) return

    const previousToken = handledToken.current
    handledToken.current = token
    let cancelled = false
    let started = false
    let tour: ReturnType<typeof introJs.tour> | null = null
    let holeTimer = 0

    const run = async () => {
      await waitForElement(definition.ready, 6000)
      await wait(manual ? 280 : 900)
      if (cancelled) return
      if (isMobileViewport()) closeMobile()

      const steps = definition.steps
        .map(stepForViewport)
        .filter((step) => {
          const element = document.querySelector(step.element)
          return element ? isElementVisible(element) : false
        })
        .map((step) => ({
          title: step.title,
          intro: step.description,
          element: step.element,
          position: step.position,
          disableInteraction: true,
        }))

      if (steps.length === 0) return

      tour = introJs.tour()
      tour.setOptions({
        steps,
        nextLabel: 'Avançar',
        prevLabel: 'Voltar',
        skipLabel: 'Pular',
        doneLabel: 'Finalizar',
        exitOnOverlayClick: false,
        exitOnEsc: true,
        showProgress: true,
        showBullets: false,
        scrollToElement: false,
        scrollTo: 'off',
        autoPosition: false,
        overlayOpacity: 0.72,
        disableInteraction: true,
        helperElementPadding: 12,
        tooltipClass: 'soaco-tour',
        highlightClass: 'soaco-tour-highlight',
        buttonClass: 'soaco-tour-btn',
      })

      const decorate = () => decorateTooltip((tour?.getCurrentStep() ?? 0) + 1, steps.length)

      const trackHole = () => {
        window.clearTimeout(holeTimer)
        decorate()
        updateBlurHole()
        const helper = document.querySelector('.introjs-helperLayer')
        const finish = () => {
          updateBlurHole()
          helper?.removeEventListener('transitionend', finish)
        }
        helper?.addEventListener('transitionend', finish)
        holeTimer = window.setTimeout(() => {
          helper?.removeEventListener('transitionend', finish)
          // O intro.js redesenha o balão no meio da troca de passo e apaga o contador.
          decorate()
          updateBlurHole()
        }, 520)
      }

      const roomAbove = (target: Element) => roomAboveFor(steps.find((step) => target.matches(step.element))?.position)

      const syncTooltip = async (target?: HTMLElement) => {
        decorate()
        const element = target ?? document.querySelector('.introjs-showElement')
        syncFocusClass(element)
        if (element instanceof HTMLElement) {
          await revealTourStep(element, () => tour?.refresh(), roomAbove(element))
        }
        if (cancelled) return
        trackHole()
      }

      tour.onBeforeChange(async (target) => {
        if (cancelled) return false
        syncFocusClass(target)
        if (target) await scrollTargetIntoPlace(target, false, roomAbove(target))
        return true
      })

      tour.onAfterChange((target) => {
        void syncTooltip(target)
      })

      tour.onComplete(() => {
        unmountTourChrome()
        closeMobile()
      })

      tour.onExit(() => {
        unmountTourChrome()
        closeMobile()
      })

      started = true
      markTourSeen(definition.id)
      mountTourChrome()
      window.addEventListener('resize', updateBlurHole)
      window.addEventListener('scroll', updateBlurHole, true)
      await tour.start()
      await syncTooltip()
    }

    void run()

    return () => {
      cancelled = true
      // Cancelado antes de abrir (ex.: remontagem do StrictMode): permite nova tentativa.
      if (!started) handledToken.current = previousToken
      window.clearTimeout(holeTimer)
      window.removeEventListener('resize', updateBlurHole)
      window.removeEventListener('scroll', updateBlurHole, true)
      unmountTourChrome()
      void tour?.exit(true)
    }
  }, [token, pathname, closeMobile])

  return null
}

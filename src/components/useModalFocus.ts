import { useLayoutEffect, useRef, type RefObject } from 'react'

const selector =
  'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]'

function focusables(modal: HTMLElement) {
  return [...modal.querySelectorAll<HTMLElement>(selector)].filter(
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[inert]'),
  )
}

type Entry = {
  box: HTMLElement
  priority: number
  initial: () => HTMLElement | null
  escape: () => (() => void) | undefined
}

// The order of React layout effects is not the z-order. In particular, a save
// recovery dialog must remain above any newly mounted combat or reset dialog.
const stack: Entry[] = []
const top = () =>
  stack.reduce<Entry | undefined>((current, entry) => {
    if (!entry.box.isConnected) return current
    return !current || entry.priority >= current.priority ? entry : current
  }, undefined)
export const hasActiveModal = () => !!top()

function focusInitial(entry: Entry) {
  const preferred = entry.initial()
  const target =
    preferred && entry.box.contains(preferred) && !preferred.matches(':disabled')
      ? preferred
      : (focusables(entry.box)[0] ?? entry.box)
  if (target === entry.box && target.tabIndex < 0) target.tabIndex = -1
  target.focus({ preventScroll: true })
}

function updateSemantics() {
  const active = top()
  for (const entry of stack) {
    const value = entry === active ? 'true' : 'false'
    if (entry.box.getAttribute('aria-modal') !== value) entry.box.setAttribute('aria-modal', value)
  }
  return active
}

function containsTarget(box: HTMLElement, target: EventTarget | null) {
  return target instanceof Node && box.contains(target)
}

function stop(event: Event) {
  if (event.cancelable) event.preventDefault()
  event.stopImmediatePropagation()
}

function key(event: KeyboardEvent) {
  const active = top()
  if (!active) return
  const { box } = active
  if (event.key === 'Escape') {
    // Escape on a non-dismissable top modal must never reach an underlying
    // pause or destructive confirmation, even if focus is displaced.
    stop(event)
    active.escape()?.()
    return
  }
  if (event.key === 'Tab') {
    const targets = focusables(box)
    const index = targets.indexOf(document.activeElement as HTMLElement)
    stop(event)
    if (!targets.length) focusInitial(active)
    else
      targets[
        event.shiftKey
          ? index <= 0
            ? targets.length - 1
            : index - 1
          : index < 0 || index === targets.length - 1
            ? 0
            : index + 1
      ].focus()
    return
  }
  if (!containsTarget(box, event.target)) {
    stop(event)
    focusInitial(active)
  }
}

function trap(event: FocusEvent) {
  const active = top()
  if (active && !containsTarget(active.box, event.target)) {
    event.stopImmediatePropagation()
    focusInitial(active)
  }
}

function pointer(event: Event) {
  const active = top()
  if (active && !containsTarget(active.box, event.target)) stop(event)
}

const pointerEvents = [
  'pointerdown',
  'pointermove',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'auxclick',
  'dblclick',
  'contextmenu',
  'touchstart',
  'touchmove',
  'touchend',
  'wheel',
]

function listen() {
  // Window capture precedes document-level shortcuts and React handlers. The
  // normal, non-modal panels are unaffected once the stack becomes empty.
  window.addEventListener('keydown', key, true)
  window.addEventListener('focusin', trap, true)
  for (const name of pointerEvents)
    window.addEventListener(name, pointer, { capture: true, passive: false })
}
function unlisten() {
  window.removeEventListener('keydown', key, true)
  window.removeEventListener('focusin', trap, true)
  for (const name of pointerEvents) window.removeEventListener(name, pointer, true)
}
function register(entry: Entry) {
  if (!stack.length) listen()
  stack.push(entry)
  const active = updateSemantics()
  if (active === entry && !entry.box.contains(document.activeElement)) focusInitial(entry)
}
function unregister(entry: Entry) {
  // Ref cleanup may run after the old node has disconnected, so determine the
  // exposed entry by identity rather than the current document DOM order.
  const previous = stack.reduce<Entry | undefined>(
    (current, candidate) => (!current || candidate.priority >= current.priority ? candidate : current),
    undefined,
  )
  const index = stack.indexOf(entry)
  if (index !== -1) stack.splice(index, 1)
  const active = updateSemantics()
  if (!stack.length) unlisten()
  if (active && (previous === entry || !active.box.contains(document.activeElement)))
    focusInitial(active)
}

export function useModalFocus<T extends HTMLElement>(
  modal: RefObject<T | null>,
  initial: RefObject<HTMLElement | null>,
  onEscape?: () => void,
  step?: unknown,
  priority = 0,
) {
  const escape = useRef(onEscape)
  escape.current = onEscape
  const entry = useRef<Entry | null>(null)
  const previousStep = useRef(step)
  // Reconcile each layout pass so conditionally mounted modal refs register
  // and unregister even when the hook itself stays mounted.
  useLayoutEffect(() => {
    const box = modal.current
    if (entry.current && entry.current.box !== box) {
      unregister(entry.current)
      entry.current = null
    }
    if (box && !entry.current) {
      entry.current = { box, priority, initial: () => initial.current, escape: () => escape.current }
      register(entry.current)
    } else if (entry.current) {
      entry.current.priority = priority
      const active = updateSemantics()
      if (
        active === entry.current &&
        (!active.box.contains(document.activeElement) ||
          (previousStep.current !== step && initial.current instanceof HTMLButtonElement))
      )
        focusInitial(active)
    }
    previousStep.current = step
  })
  useLayoutEffect(
    () => () => {
      if (entry.current) unregister(entry.current)
      entry.current = null
    },
    [],
  )
}

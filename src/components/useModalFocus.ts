import { useLayoutEffect, useRef, type RefObject } from 'react'

const selector =
  'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), summary, [tabindex="0"]'

function focusables(modal: HTMLElement) {
  return [...modal.querySelectorAll<HTMLElement>(selector)].filter(
    (el) => el.tabIndex >= 0 && el.getClientRects().length > 0 && !el.closest('[inert]'),
  )
}

// Capture events at the document so a programmatically displaced focus cannot escape the dialog.
// With nested dialogs only the last (topmost) modal handles the event.
export function useModalFocus<T extends HTMLElement>(
  modal: RefObject<T | null>,
  initial: RefObject<HTMLElement | null>,
  onEscape?: () => void,
  step?: unknown,
) {
  const escape = useRef(onEscape)
  escape.current = onEscape
  useLayoutEffect(() => {
    const box = modal.current
    if (!box) return
    const topmost = () => [...document.querySelectorAll('[aria-modal="true"]')].at(-1) === box
    const focusInitial = () => (initial.current ?? focusables(box)[0])?.focus({ preventScroll: true })
    if (!box.contains(document.activeElement)) focusInitial()
    else if (step !== undefined && initial.current instanceof HTMLButtonElement) focusInitial()
    const key = (event: KeyboardEvent) => {
      if (!topmost()) return
      if (event.key === 'Escape' && escape.current) {
        event.preventDefault()
        event.stopImmediatePropagation()
        escape.current()
      } else if (event.key === 'Tab') {
        const targets = focusables(box)
        const active = document.activeElement
        const index = targets.indexOf(active as HTMLElement)
        if (
          !targets.length ||
          (event.shiftKey && index <= 0) ||
          (!event.shiftKey && (index === targets.length - 1 || !box.contains(active)))
        ) {
          event.preventDefault()
          event.stopPropagation()
          if (targets.length) targets[event.shiftKey ? targets.length - 1 : 0].focus()
          else focusInitial()
        }
      }
    }
    const trap = (event: FocusEvent) => {
      if (topmost() && !box.contains(event.target as Node)) focusInitial()
    }
    document.addEventListener('keydown', key, true)
    document.addEventListener('focusin', trap, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      document.removeEventListener('focusin', trap, true)
    }
  }, [modal, initial, step])
}

declare namespace svelteHTML {
  interface HTMLAttributes<T extends EventTarget = EventTarget> {
    // Custom onmodal-esc event
    'onmodal-esc'?: (event: CustomEvent<KeyboardEvent>) => void
  }
}

declare module 'stacking-order' {
  export function compare(a: Element, b: Element): number
}

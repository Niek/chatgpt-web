import type { Component } from 'svelte'
import { writable } from 'svelte/store'

type Modal = { component: Component<any>; props: Record<string, unknown> }
export const modalStack = writable<Modal[]>([])

export function openModal<Props extends Record<string, any>>(
  component: Component<Props>,
  props: NoInfer<Props>
) {
  modalStack.update((stack) => [...stack, { component, props }])
}

export function closeModal() {
  modalStack.update((stack) => stack.slice(0, -1))
}

import { onMounted, onBeforeUnmount, ref, type Ref } from 'vue'

export function useClickOutside(target: Ref<HTMLElement | null>, handler: () => void) {
  const listener = (e: MouseEvent) => {
    if (!target.value) return
    if (target.value.contains(e.target as Node)) return
    handler()
  }
  onMounted(() => document.addEventListener('mousedown', listener))
  onBeforeUnmount(() => document.removeEventListener('mousedown', listener))
}

export function useDisclosure(initial = false) {
  const open = ref(initial)
  function show() { open.value = true }
  function hide() { open.value = false }
  function toggle() { open.value = !open.value }
  return { open, show, hide, toggle }
}
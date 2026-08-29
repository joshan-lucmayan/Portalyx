<template>
  <Teleport to="body">
    <Transition name="modal">
      <div v-if="open" class="modal-backdrop" @click.self="onBackdrop">
        <div :class="['modal', `modal--${size}`]" role="dialog" aria-modal="true" :aria-labelledby="titleId">
          <header class="modal__header">
            <h2 :id="titleId" class="modal__title">{{ title }}</h2>
            <button type="button" class="modal__close" aria-label="Close" @click="onBackdrop">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-5 w-5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
          </header>
          <div class="modal__body">
            <slot />
          </div>
          <footer v-if="$slots.footer" class="modal__footer">
            <slot name="footer" />
          </footer>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { useId, watch } from 'vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  closeOnBackdrop?: boolean
  size?: 'sm' | 'md' | 'lg'
}>(), {
  closeOnBackdrop: true,
  size: 'md',
})

const emit = defineEmits<{ 'update:open': [v: boolean]; close: [] }>()

const titleId = useId()

function onBackdrop() {
  if (props.closeOnBackdrop) {
    emit('update:open', false)
    emit('close')
  }
}

watch(() => props.open, (v) => {
  if (typeof document === 'undefined') return
  if (v) document.body.style.overflow = 'hidden'
  else document.body.style.overflow = ''
})
</script>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 34, 53, 0.55);
  z-index: 100;
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding: 4rem 1rem 2rem;
  overflow-y: auto;
}
.modal {
  background: #fff;
  border-radius: 0.75rem;
  box-shadow: 0 24px 48px rgba(15, 34, 53, 0.20);
  width: 100%;
  max-width: 30rem;
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 6rem);
}
.modal--sm { max-width: 24rem; }
.modal--lg { max-width: 44rem; }
.modal__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 1.25rem;
  border-bottom: 1px solid var(--color-border);
}
.modal__title { font-size: 1.0625rem; font-weight: 600; color: var(--color-primary-950); }
.modal__close { background: transparent; border: 0; color: var(--color-primary-500); padding: 0.25rem; border-radius: 0.375rem; cursor: pointer; }
.modal__close:hover { color: var(--color-primary-900); background: var(--color-surface-2); }
.modal__body { padding: 1.25rem; overflow-y: auto; }
.modal__footer {
  padding: 0.875rem 1.25rem;
  border-top: 1px solid var(--color-border);
  background: var(--color-surface-2);
  display: flex;
  gap: 0.5rem;
  justify-content: flex-end;
  border-bottom-left-radius: 0.75rem;
  border-bottom-right-radius: 0.75rem;
}

.modal-enter-active, .modal-leave-active { transition: opacity 160ms ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; }
.modal-enter-active .modal, .modal-leave-active .modal { transition: transform 160ms ease, opacity 160ms ease; }
.modal-enter-from .modal, .modal-leave-to .modal { transform: translateY(-8px); opacity: 0; }
</style>

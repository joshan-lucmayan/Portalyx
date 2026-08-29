<template>
  <div class="app-field" :class="{ 'has-error': !!error }">
    <label v-if="label" :for="fieldId" class="app-field__label">
      {{ label }}<span v-if="required" class="app-field__required">*</span>
    </label>
    <div class="app-field__control">
      <span v-if="$slots.prefix" class="app-field__affix"><slot name="prefix" /></span>
      <input
        v-if="!multiline"
        :id="fieldId"
        :type="computedType"
        :value="modelValue"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :required="required"
        :disabled="disabled"
        :aria-invalid="!!error || undefined"
        :aria-describedby="describedBy"
        v-bind="$attrs"
        @input="onInput"
      />
      <textarea
        v-else
        :id="fieldId"
        :value="modelValue ?? ''"
        :placeholder="placeholder"
        :required="required"
        :disabled="disabled"
        :rows="rows"
        :aria-invalid="!!error || undefined"
        :aria-describedby="describedBy"
        v-bind="$attrs"
        @input="onInput"
      />
      <span v-if="type === 'password' && modelValue" class="app-field__suffix">
        <button
          type="button"
          class="app-field__toggle"
          :aria-label="revealed ? 'Hide password' : 'Show password'"
          @click="revealed = !revealed"
        >
          <svg v-if="!revealed" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>
          </svg>
          <svg v-else xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" class="h-4 w-4">
            <path d="M17.94 17.94A10.5 10.5 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 4.06-5.06M9.9 4.24A9.84 9.84 0 0 1 12 4c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19M14.12 14.12a3 3 0 0 1-4.24-4.24"/>
            <line x1="2" y1="2" x2="22" y2="22"/>
          </svg>
        </button>
      </span>
    </div>
    <p v-if="hint && !error" :id="`${fieldId}-hint`" class="app-field__hint">{{ hint }}</p>
    <p v-if="error" :id="`${fieldId}-error`" class="app-field__error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, useId } from 'vue'

const props = withDefaults(defineProps<{
  modelValue?: string | number | null
  label?: string
  type?: string
  placeholder?: string
  hint?: string
  error?: string | null
  required?: boolean
  disabled?: boolean
  autocomplete?: string
  multiline?: boolean
  rows?: number
}>(), {
  modelValue: '',
  type: 'text',
  rows: 4,
})

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()

const fieldId = useId()
const revealed = ref(false)
const computedType = computed(() => {
  if (props.type !== 'password') return props.type
  return revealed.value ? 'text' : 'password'
})
const describedBy = computed(() => {
  if (props.error) return `${fieldId}-error`
  if (props.hint) return `${fieldId}-hint`
  return undefined
})

function onInput(e: Event) {
  const target = e.target as HTMLInputElement | HTMLTextAreaElement
  emit('update:modelValue', target.value)
}
</script>

<style scoped>
.app-field { display: flex; flex-direction: column; gap: 0.375rem; }
.app-field__label {
  font-size: 0.875rem;
  font-weight: 500;
  color: var(--color-primary-900);
}
.app-field__required { color: var(--color-danger); margin-left: 0.125rem; }
.app-field__control { position: relative; display: flex; align-items: center; }
.app-field__control input,
.app-field__control textarea {
  width: 100%;
  border: 1px solid var(--color-border-strong);
  background: #fff;
  color: var(--color-primary-950);
  border-radius: 0.5rem;
  padding: 0.625rem 0.75rem;
  font-size: 0.9375rem;
  line-height: 1.25rem;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
.app-field__control input:focus,
.app-field__control textarea:focus {
  border-color: var(--color-primary-500);
  outline: none;
  box-shadow: 0 0 0 3px var(--color-primary-100);
}
.app-field.has-error .app-field__control input,
.app-field.has-error .app-field__control textarea {
  border-color: var(--color-danger);
}
.app-field.has-error .app-field__control input:focus,
.app-field.has-error .app-field__control textarea:focus {
  box-shadow: 0 0 0 3px var(--color-danger-soft);
}
.app-field__affix { position: absolute; left: 0.75rem; color: var(--color-primary-500); pointer-events: none; }
.app-field__control input { padding-left: 2.25rem; }
.app-field__suffix { position: absolute; right: 0.5rem; display: inline-flex; }
.app-field__toggle {
  background: transparent;
  border: 0;
  color: var(--color-primary-500);
  padding: 0.375rem;
  border-radius: 0.375rem;
  display: inline-flex;
}
.app-field__toggle:hover { color: var(--color-primary-800); background: var(--color-surface-2); }
.app-field__hint { font-size: 0.8125rem; color: var(--color-primary-500); }
.app-field__error { font-size: 0.8125rem; color: var(--color-danger); }
</style>

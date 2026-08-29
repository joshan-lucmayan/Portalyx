<template>
  <div class="app-field" :class="{ 'has-error': !!error }">
    <label v-if="label" :for="fieldId" class="app-field__label">
      {{ label }}<span v-if="required" class="app-field__required">*</span>
    </label>
    <div class="app-select">
      <select
        :id="fieldId"
        :value="modelValue ?? ''"
        :required="required"
        :disabled="disabled"
        :aria-invalid="!!error || undefined"
        @change="onChange"
      >
        <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
        <option
          v-for="opt in normalizedOptions"
          :key="String(opt.value)"
          :value="String(opt.value)"
          :disabled="opt.disabled"
        >
          {{ opt.label }}
        </option>
      </select>
      <svg class="app-select__chevron" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
        <polyline points="6 9 12 15 18 9"/>
      </svg>
    </div>
    <p v-if="error" class="app-field__error" role="alert">{{ error }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, useId } from 'vue'

interface SelectOption {
  value: string | number
  label: string
  disabled?: boolean
}

const props = defineProps<{
  modelValue?: string | number | null
  options: Array<string | SelectOption>
  label?: string
  placeholder?: string
  error?: string | null
  required?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()

const fieldId = useId()

const normalizedOptions = computed<SelectOption[]>(() =>
  props.options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o))
)

function onChange(e: Event) {
  const target = e.target as HTMLSelectElement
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
.app-field__error { font-size: 0.8125rem; color: var(--color-danger); }

.app-select { position: relative; }
.app-select select {
  appearance: none;
  width: 100%;
  border: 1px solid var(--color-border-strong);
  background: #fff;
  color: var(--color-primary-950);
  border-radius: 0.5rem;
  padding: 0.625rem 2.5rem 0.625rem 0.75rem;
  font-size: 0.9375rem;
  line-height: 1.25rem;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
.app-select select:focus {
  border-color: var(--color-primary-500);
  outline: none;
  box-shadow: 0 0 0 3px var(--color-primary-100);
}
.app-field.has-error .app-select select { border-color: var(--color-danger); }
.app-select__chevron {
  position: absolute;
  right: 0.75rem;
  top: 50%;
  transform: translateY(-50%);
  width: 1rem;
  height: 1rem;
  color: var(--color-primary-500);
  pointer-events: none;
}
</style>

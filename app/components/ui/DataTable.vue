<template>
  <div class="data-table-wrap" :class="{ 'is-empty': rows.length === 0 }">
    <table v-if="rows.length" class="data-table">
      <thead>
        <tr>
          <th v-for="col in columns" :key="col.key" :class="col.headerClass" :style="col.headerStyle">
            {{ col.label }}
          </th>
          <th v-if="$slots.actions" class="data-table__actions-col">Actions</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="(row, i) in rows" :key="rowKey ? String(row[rowKey as keyof T]) : i" :class="{ 'is-striped': striped, 'is-clickable': clickable }" @click="clickable && $emit('rowClick', row)">
          <td v-for="col in columns" :key="col.key" :class="col.cellClass">
            <slot :name="`cell-${col.key}`" :row="row" :value="(row as Record<string, unknown>)[col.key]">
              {{ formatCell(row, col) }}
            </slot>
          </td>
          <td v-if="$slots.actions" class="data-table__actions-cell" @click.stop>
            <slot name="actions" :row="row" />
          </td>
        </tr>
      </tbody>
    </table>
    <div v-else class="data-table__empty">
      <slot name="empty">
        <p class="muted">No records yet.</p>
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts" generic="T extends object">
export interface DataTableColumn<R = unknown> {
  key: string
  label: string
  headerClass?: string
  headerStyle?: string
  cellClass?: string
  format?: (value: unknown, row: R) => string
}

withDefaults(defineProps<{
  columns: DataTableColumn[]
  rows: T[]
  rowKey?: keyof T
  striped?: boolean
  clickable?: boolean
}>(), {
  rows: () => [] as T[],
  striped: true,
  clickable: false,
})

defineEmits<{ rowClick: [row: T] }>()

function formatCell(row: T, col: DataTableColumn<T>): string {
  if (!col.format) {
    const v = (row as Record<string, unknown>)[col.key]
    if (v === null || v === undefined) return '—'
    return String(v)
  }
  return col.format((row as Record<string, unknown>)[col.key], row)
}
</script>

<style scoped>
.data-table-wrap {
  border: 1px solid var(--color-border);
  border-radius: 0.625rem;
  overflow-x: auto;
  background: #fff;
}
.data-table-wrap.is-empty { background: transparent; border: 0; }
.data-table { width: 100%; border-collapse: collapse; font-size: 0.9375rem; }
.data-table thead th {
  text-align: left;
  font-weight: 600;
  font-size: 0.75rem;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--color-primary-500);
  background: var(--color-surface-2);
  padding: 0.625rem 0.875rem;
  border-bottom: 1px solid var(--color-border);
  white-space: nowrap;
}
.data-table tbody td {
  padding: 0.75rem 0.875rem;
  border-bottom: 1px solid var(--color-border);
  color: var(--color-primary-900);
  vertical-align: middle;
}
.data-table tbody tr.is-striped:nth-child(even) td { background: var(--color-surface-2); }
.data-table tbody tr.is-clickable { cursor: pointer; }
.data-table tbody tr.is-clickable:hover td { background: var(--color-primary-50); }
.data-table tbody tr:last-child td { border-bottom: 0; }
.data-table__actions-col { text-align: right; width: 1%; white-space: nowrap; }
.data-table__actions-cell { text-align: right; white-space: nowrap; }
.data-table__actions-cell :deep(button) { margin-left: 0.25rem; }
.data-table__empty { padding: 2rem 1rem; text-align: center; }
.muted { color: var(--color-primary-500); }
</style>

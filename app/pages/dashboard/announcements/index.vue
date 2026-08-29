<template>
  <div>
    <PageHeader title="Announcements" description="Updates and announcements from the school." />

    <div v-if="pending" class="loading-block">Loading…</div>
    <template v-else>
      <EmptyState
        v-if="items.length === 0"
        title="No announcements"
        description="There are no announcements for you right now."
      />
      <div class="ann-list">
        <article v-for="a in items" :key="a.id" class="ann-card" :class="{ 'is-pinned': a.pinned }">
          <div class="ann-head">
            <h2 class="ann-title">{{ a.title }}</h2>
            <StatusBadge v-if="a.pinned" tone="accent" label="Pinned" />
          </div>
          <p class="ann-meta">
            {{ formatDate(a.publishedAt ?? a.createdAt) }}
            <span v-if="a.expiresAt" class="ann-expiry"> · until {{ formatDate(a.expiresAt) }}</span>
          </p>
          <p class="ann-body">{{ a.body }}</p>
        </article>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { useAsyncData } from '#app'
import { apiFetch } from '~/composables/useApi'

definePageMeta({ layout: 'app', middleware: 'auth' })
useSeoMeta({ title: 'Announcements' })

interface AnnouncementRow {
  id: string
  title: string
  body: string
  pinned: boolean
  publishedAt: string | null
  expiresAt: string | null
  createdAt: string
}

const { data, pending } = await useAsyncData<AnnouncementRow[]>('announcements', () =>
  apiFetch<AnnouncementRow[]>('/api/announcements'),
)
const items = computed(() => data.value ?? [])

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}
</script>

<style scoped>
.ann-list { display: flex; flex-direction: column; gap: 1rem; }
.ann-card { background: #fff; border: 1px solid var(--color-border); border-radius: 0.75rem; padding: 1.25rem; }
.ann-card.is-pinned { border-color: var(--color-accent-400, #eab308); }
.ann-head { display: flex; align-items: center; justify-content: space-between; gap: 0.75rem; }
.ann-title { font-size: 1.0625rem; font-weight: 600; color: var(--color-primary-900); }
.ann-meta { font-size: 0.8125rem; color: var(--color-primary-500); margin-top: 0.25rem; }
.ann-expiry { font-style: italic; }
.ann-body { margin-top: 0.625rem; color: var(--color-primary-800); line-height: 1.55; white-space: pre-wrap; }
.loading-block { padding: 2rem; text-align: center; color: var(--color-primary-500); }
</style>

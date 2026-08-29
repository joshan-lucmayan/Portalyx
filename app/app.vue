<template>
  <NuxtLoadingIndicator color="#234468" />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>

<script setup lang="ts">
import { useAuth } from '~/composables/useAuth'

if (import.meta.client) {
  const { refresh } = useAuth()
  await refresh()
}
</script>

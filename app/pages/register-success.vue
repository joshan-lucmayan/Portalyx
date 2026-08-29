<template>
  <div class="success">
    <h1 class="auth-title serif">Account created</h1>
    <p class="auth-sub">Your Portalyx account is ready. The school office will review your application.</p>
    <ul class="success__list">
      <li>1. We have recorded your account and your application.</li>
      <li>2. You can sign in to track your enrollment status from your dashboard.</li>
      <li>3. Once approved, you will be assigned to a section for the current school year.</li>
    </ul>
    <AppButton variant="primary" to="/dashboard" block>Go to my dashboard</AppButton>
  </div>
</template>

<script setup lang="ts">
definePageMeta({ layout: 'auth', middleware: [] })
useSeoMeta({ title: 'Account created' })
</script>

<style scoped>
.success { text-align: left; }
.success__list { margin: 1.25rem 0 1.5rem; padding-left: 1rem; color: var(--color-primary-700); font-size: 0.9375rem; line-height: 1.6; }
</style>

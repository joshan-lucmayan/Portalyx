<template>
  <div class="auth-layout">
    <div class="auth-layout__top">
      <BrandMark />
    </div>
    <main class="auth-layout__main">
      <div class="auth-layout__card">
        <slot />
      </div>
      <p class="auth-layout__footer">
        Need help? Contact your school office.
      </p>
    </main>
  </div>
</template>

<style scoped>
.auth-layout {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: linear-gradient(180deg, #f4f7fb 0%, #eef2f7 100%);
}
.auth-layout__top {
  padding: 1.5rem 1.5rem 0;
  display: flex;
  justify-content: flex-start;
}
.auth-layout__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 2rem 1rem 3rem;
}
.auth-layout__card {
  background: #fff;
  border: 1px solid var(--color-border);
  border-radius: 0.875rem;
  box-shadow: 0 8px 24px rgba(15, 34, 53, 0.06);
  padding: 2rem 1.75rem;
  width: 100%;
  max-width: 26rem;
}
.auth-layout__footer {
  margin-top: 1.5rem;
  color: var(--color-primary-500);
  font-size: 0.875rem;
}
</style>

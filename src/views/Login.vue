<template>
  <section class="login-page">
    <!-- Left: file logos orbiting the portal name -->
    <OrbitingFiles class="art-panel">
      <div class="brand">
        <AciLogo class="brand-logo" :size="46" />
        <strong>Consumer &amp; <br />Market Insights</strong>
      </div>
    </OrbitingFiles>

    <!-- Right: form panel -->
    <div class="form-panel">
      <div class="form-inner">
        <p class="eyebrow">Welcome!</p>
        <h1 class="title">Consumer & Market Insights (CMI) Portal</h1>

        <form class="login-form" @submit.prevent="handleLogin">
          <div class="field">
            <label for="login-user">User ID</label>
            <div class="input-glow" @pointermove="trackGlow">
              <div class="input-wrap">
                <i class="bx bx-user"></i>
                <input id="login-user" v-model="email" type="text" placeholder="Enter your User ID"
                  autocomplete="username" required />
              </div>
            </div>
          </div>

          <div class="field">
            <label for="login-password">Password</label>
            <div class="input-glow" @pointermove="trackGlow">
              <div class="input-wrap">
                <i class="bx bx-lock-alt"></i>
                <input id="login-password" v-model="password" :type="showPassword ? 'text' : 'password'"
                  placeholder="••••••••" required />
                <button type="button" class="toggle-eye" :aria-label="showPassword ? 'Hide password' : 'Show password'"
                  @click="showPassword = !showPassword">
                  <i class="bx" :class="showPassword ? 'bx-show' : 'bx-hide'"></i>
                </button>
              </div>
            </div>
          </div>

          <button type="submit" class="submit-btn" :disabled="loading">
            {{ loading ? "Logging in..." : "Log In" }}
            <i class="bx bx-right-arrow-alt"></i>
          </button>
        </form>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref } from "vue";
import { useRouter } from "vue-router";

import AciLogo from "@/components/common/AciLogo.vue";
import OrbitingFiles from "@/components/common/OrbitingFiles.vue";
import { useLoginStore } from "@/stores/login";
import { showNotification } from "@/utilities/notification";
import { errorMessage } from "@/utilities/api";

const router = useRouter();
const loginStore = useLoginStore();

const email = ref("");
const password = ref("");
const showPassword = ref(false);
const loading = ref(false);

/* moves the blue glow around an input to follow the pointer */
const trackGlow = (e) => {
  const box = e.currentTarget.getBoundingClientRect();
  e.currentTarget.style.setProperty("--x", `${e.clientX - box.left}px`);
  e.currentTarget.style.setProperty("--y", `${e.clientY - box.top}px`);
};

const handleLogin = async () => {
  loading.value = true;

  try {
    const data = await loginStore.login(email.value.trim(), password.value);
    showNotification("success", data.message || "Login Success");
    router.push({ name: "home" });
  } catch (error) {
    showNotification("error", errorMessage(error, "Invalid user Id or password"));
  } finally {
    loading.value = false;
  }
};
</script>

<style scoped lang="scss">
/* one scene: the orbit's rings run on behind the form card */
.login-page {
  position: relative;
  display: grid;
  grid-template-columns: 1.1fr 1fr;
  min-height: 100vh;
  min-height: 100dvh;
  overflow: hidden;
  background:
    radial-gradient(circle at 88% 100%, rgba(33, 150, 243, 0.28) 0%, transparent 45%),
    radial-gradient(circle at 0% 0%, rgba(66, 133, 244, 0.3) 0%, transparent 42%),
    linear-gradient(120deg, #0a3478 0%, #072357 48%, #051b45 100%);
}

/* ---------- left orbit panel ---------- */
.art-panel {
  min-width: 0;
}

.brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: #fff;
  font-size: clamp(12px, 1.2vw, 18px);
  line-height: 1.35;
  text-align: center;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.brand-logo {
  box-shadow:
    0 0 0 6px rgba(255, 255, 255, 0.12),
    0 0 36px 6px rgba(100, 181, 246, 0.55),
    0 12px 20px -6px rgba(2, 10, 30, 0.7);
}

/* ---------- right form panel ---------- */
.form-panel {
  position: relative;
  z-index: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(28px, 5vw, 56px) clamp(20px, 5vw, 56px);
  padding-bottom: calc(clamp(28px, 5vw, 56px) + env(safe-area-inset-bottom, 0px));
}

.form-inner {
  width: 100%;
  max-width: 460px;
  padding: clamp(24px, 3.4vw, 44px);
  border-radius: 28px;
  border: 1px solid rgba(144, 202, 249, 0.22);
  background: linear-gradient(150deg, rgba(120, 180, 255, 0.17) 0%, rgba(20, 60, 130, 0.32) 100%);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.16),
    0 40px 80px -30px rgba(2, 10, 30, 0.75);
  animation: card-in 0.9s cubic-bezier(0.22, 1, 0.36, 1) backwards;
}

.eyebrow {
  font-size: 14px;
  font-weight: 600;
  color: #90caf9;
  margin: 0 0 6px;
  animation: slide-in 0.6s 0.1s backwards;
}

.title {
  font-size: clamp(20px, 2.4vw, 28px);
  line-height: 1.3;
  font-weight: 700;
  color: #fff;
  letter-spacing: -0.02em;
  margin: 0 0 clamp(20px, 4vw, 32px);
  overflow-wrap: break-word;
  animation: slide-in 0.6s 0.2s backwards;
}

@keyframes card-in {
  from {
    opacity: 0;
    transform: translateY(24px);
  }
}

@keyframes slide-in {
  from {
    opacity: 0;
    transform: translateX(-24px);
  }
}

.login-form {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  animation: slide-in 0.6s 0.3s backwards;

  &:nth-of-type(2) {
    animation-delay: 0.4s;
  }

  label {
    font-size: 13px;
    font-weight: 600;
    color: #d6e6fb;
  }
}

/* the glow shows through the 2px gap between this box and the input */
.input-glow {
  position: relative;
  padding: 2px;
  border-radius: 14px;

  &::before {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    background: radial-gradient(110px circle at var(--x, 50%) var(--y, 50%), #2196f3, transparent 80%);
    opacity: 0;
    transition: opacity 0.3s ease;
  }

  &:hover::before {
    opacity: 1;
  }
}

.input-wrap {
  position: relative;
  display: flex;
  align-items: center;

  >i {
    position: absolute;
    left: 16px;
    z-index: 1;
    font-size: 17px;
    color: #90caf9;
    pointer-events: none;
  }

  input {
    width: 100%;
    height: 48px;
    padding: 0 48px 0 44px;
    border-radius: 12px;
    border: 1px solid rgba(144, 202, 249, 0.28);
    background: #0c2f69;
    color: #fff;
    font-size: 14.5px;
    outline: none;
    transition: border-color 0.25s ease, box-shadow 0.25s ease;

    &::placeholder {
      color: #9ab6dc;
    }

    &:focus {
      border-color: #64b5f6;
      box-shadow: 0 0 0 4px rgba(100, 181, 246, 0.22);
    }

    /* browsers paint saved logins pale blue; keep them the same as typed text */
    &:-webkit-autofill {
      -webkit-text-fill-color: #fff;
      caret-color: #fff;
      box-shadow: inset 0 0 0 100px #0c2f69;
    }

    &:-webkit-autofill:focus {
      box-shadow: inset 0 0 0 100px #0c2f69, 0 0 0 4px rgba(100, 181, 246, 0.22);
    }
  }
}

.toggle-eye {
  position: absolute;
  right: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  border: none;
  border-radius: 8px;
  background: none;
  color: #90caf9;
  font-size: 17px;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid #2196f3;
  }
}

.submit-btn {
  height: 48px;
  margin: 4px 2px 0;
  border: none;
  border-radius: 12px;
  background: linear-gradient(135deg, #1976d2, #1565c0 50%, #2196f3);
  background-size: 200% 200%;
  color: #fff;
  font-size: 15px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background-position 0.4s ease;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25), 0 14px 30px -10px rgba(33, 150, 243, 0.65);
  animation: slide-in 0.6s 0.5s backwards;

  i {
    font-size: 18px;
    transition: transform 0.25s ease;
  }

  &:hover:not(:disabled) {
    background-position: 100% 0;
    transform: translateY(-2px);
    box-shadow: 0 16px 30px -8px rgba(33, 150, 243, 0.6);

    i {
      transform: translateX(4px);
    }
  }

  &:focus-visible {
    outline: 2px solid #90caf9;
    outline-offset: 3px;
  }

  &:disabled {
    opacity: 0.7;
    cursor: default;
  }
}

/* ---------- breakpoints ---------- */

/* small tablets & phones: the rings become a banner above the form */
@media (max-width: 760px) {
  .login-page {
    grid-template-columns: 1fr;
    grid-template-rows: clamp(180px, 34vh, 300px) 1fr;
  }

  .form-panel {
    align-items: flex-start;
    padding-top: 4px;
  }

  /* the title is right below, so the banner only needs the logo */
  .brand strong {
    display: none;
  }

  .brand-logo {
    transform: scale(0.8);
  }

  .input-wrap input {
    font-size: 16px; /* keeps iOS from zooming the page on focus */
  }
}

/* short/landscape phones: drop the banner so the form fits without scrolling */
@media (max-height: 500px) and (orientation: landscape) {
  .login-page {
    grid-template-columns: 1fr;
    grid-template-rows: 1fr;
  }

  .art-panel {
    display: none;
  }

  .form-panel {
    padding-block: 10px;
  }

  .form-inner {
    padding-block: 12px;
  }

  .title {
    margin-bottom: 14px;
  }

  .login-form {
    gap: 12px;
  }
}

@media (prefers-reduced-motion: reduce) {

  .form-inner,
  .eyebrow,
  .title,
  .field,
  .submit-btn {
    animation: none;
  }

  .submit-btn:hover:not(:disabled) {
    transform: none;
  }
}
</style>

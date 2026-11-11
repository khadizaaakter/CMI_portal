<script setup>
import { LockOutlined } from "@ant-design/icons-vue";

import MainLayout from "@/components/layouts/main_layout.vue";
import { useLoginStore } from "@/stores/login";

const loginStore = useLoginStore();
</script>

<template>
  <MainLayout title="No Access">
    <div class="flex flex-col items-center gap-3 px-4 py-20 text-center">
      <span class="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-[28px] text-brand-500">
        <LockOutlined />
      </span>
      <h2 class="m-0 text-lg font-bold text-[#0d2f5e]">No pages available</h2>
      <p class="m-0 max-w-md text-[13.5px] text-[#6b87a6]">
        Your role<template v-if="loginStore.roleName">
          (<strong>{{ loginStore.roleName }}</strong>)</template>
        doesn't have permission to open any page yet. Please ask an administrator
        to grant the access you need.
      </p>
    </div>
  </MainLayout>
</template>

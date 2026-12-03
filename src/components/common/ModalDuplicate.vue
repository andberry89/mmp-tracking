<template>
  <BaseModal
    v-model="localModel"
    title="Duplicate Task"
    size="sm"
    :click-to-close="!busy"
    :esc-to-close="!busy"
    @close="$emit('close')"
  >
    <p class="text-sm text-gray-700 mb-4">
      You are about to duplicate this task:
    </p>
    <p class="text-gray-800 font-medium mb-6">
      {{ task.vehicle.modelYear }} {{ task.vehicle.make }} {{ task.vehicle.model }}
    </p>

    <template #footer>
      <div class="flex justify-end gap-3">
        <button
          class="app-button app-button--secondary"
          :disabled="busy"
          @click="$emit('close')"
        >
          Cancel
        </button>
        <button
          class="app-button app-button--primary"
          :disabled="busy"
          :aria-busy="busy"
          @click="$emit('duplicate', task)"
        >
          {{ busy ? "Duplicating…" : "Duplicate" }}
        </button>
      </div>
    </template>
  </BaseModal>
</template>

<script setup lang="ts">
import { computed } from "vue";
import BaseModal from "@/components/common/BaseModal.vue";
import type { TaskDocument } from "@/types";

const props = defineProps<{ modelValue: boolean; task: TaskDocument; busy?: boolean }>();
const emit = defineEmits(["update:modelValue", "duplicate", "close"]);

const localModel = computed({
  get: () => props.modelValue,
  set: (val) => emit("update:modelValue", val),
});
</script>

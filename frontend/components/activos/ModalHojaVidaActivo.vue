<script setup>
const propiedades = defineProps({
  modelValue: Boolean,
  activo: {
    type: Object,
    default: null
  }
});

const emitir = defineEmits(['update:modelValue']);
</script>

<template>
  <UModal
    :model-value="modelValue"
    :ui="{ width: 'sm:max-w-3xl' }"
    @update:model-value="emitir('update:modelValue', $event)"
  >
    <UCard v-if="activo">
      <template #header>
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-3">
            <div class="px-3 py-1.5 rounded-xl bg-cobalto-500 text-white font-extrabold text-lg">
              {{ activo.codigo }}
            </div>
            <div>
              <h3 class="font-bold text-zinc-950 dark:text-white text-base">
                Hoja de Vida — {{ activo.tipo_activo }} {{ activo.marca }} {{ activo.modelo }}
              </h3>
              <p class="text-xs text-zinc-500 dark:text-zinc-400 flex flex-wrap items-center gap-1.5">
                <span>Custodio:</span>
                <span v-if="activo.usuario_custodio" class="font-medium text-zinc-800 dark:text-zinc-200">{{ activo.usuario_custodio }}</span>
                <UBadge v-else color="gray" variant="subtle" size="xs">Uso Compartido (Área)</UBadge>
                <span>| {{ activo.departamento }}</span>
              </p>
            </div>
          </div>
          <UButton
            color="gray"
            variant="ghost"
            icon="i-heroicons-x-mark"
            @click="emitir('update:modelValue', false)"
          />
        </div>
      </template>

      <ActivosContenidoHojaVidaActivo :activo="activo" />
    </UCard>
  </UModal>
</template>

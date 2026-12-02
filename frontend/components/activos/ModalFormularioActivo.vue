<script setup>
const propiedades = defineProps({
  modelValue: Boolean,
  activoEditar: {
    type: Object,
    default: null
  }
});

const emitir = defineEmits(['update:modelValue', 'guardado']);

const { peticion } = usarApi();
const { calcularEstadoGarantia } = usarGarantia();
const notificaciones = useToast();
const guardando = ref(false);
const codigoEditadoManualmente = ref(false);
const esEquipoCompartido = ref(false);
const menuTiposAbierto = ref(false);

const tiposActivoBase = [
  'SOBREMESA',
  'LAPTOP',
  'SERVIDOR',
  'MONITOR',
  'IMPRESORA',
  'PERIFERICO',
  'UPS',
  'REGULADOR',
  'SWITCH',
  'ROUTER',
  'CABLE'
];

const tiposSugeridos = ref([...tiposActivoBase]);

const tiposFiltradosCombobox = computed(() => {
  const termino = String(formulario.tipo_activo || '').trim().toUpperCase();
  if (!termino || tiposSugeridos.value.includes(termino)) {
    return tiposSugeridos.value;
  }
  const coincidencias = tiposSugeridos.value.filter((t) => t.includes(termino));
  return coincidencias.length ? coincidencias : tiposSugeridos.value;
});

const seleccionarTipoCombobox = (tipo) => {
  formulario.tipo_activo = tipo;
  menuTiposAbierto.value = false;
};

const cerrarMenuTiposConRetardo = () => {
  formulario.tipo_activo = String(formulario.tipo_activo || '').trim().toUpperCase();
  setTimeout(() => {
    menuTiposAbierto.value = false;
  }, 150);
};

const estadosActivo = [
  'FUNCIONAL',
  'MANTENIMIENTO',
  'DAÑADO',
  'DESINCORPORADO'
];

const cargarTiposActivos = async () => {
  try {
    const res = await peticion('/activos/tipos');
    if (Array.isArray(res?.datos) && res.datos.length) {
      tiposSugeridos.value = res.datos;
    }
  } catch {
    tiposSugeridos.value = [...tiposActivoBase];
  }
};

const sugerirCodigoAutomatico = async (forzar = false) => {
  if (propiedades.activoEditar?.id) return;
  if (codigoEditadoManualmente.value && !forzar) return;
  const tipoNormalizado = String(formulario.tipo_activo || '').trim().toUpperCase();
  if (tipoNormalizado.length < 2) return;

  try {
    const res = await peticion(`/activos/sugerir-codigo?tipo=${encodeURIComponent(tipoNormalizado)}`);
    if (res?.datos?.codigo_sugerido) {
      formulario.codigo = res.datos.codigo_sugerido;
    }
  } catch {
    // Si falla la sugerencia, el usuario puede escribir el código manualmente
  }
};

const formulario = reactive({
  codigo: '',
  tipo_activo: 'SOBREMESA',
  marca: '',
  modelo: '',
  serial: '',
  departamento: '',
  usuario_custodio: '',
  estado: 'FUNCIONAL',
  es_rotativo: false,
  observaciones: '',
  caracteristicas: {
    procesador: '',
    memoria_ram: '',
    almacenamiento: '',
    direccion_ip: '',
    sistema_operativo: '',
    detalles_adicionales: ''
  },
  // Módulo 6: Control Ligero de Garantías
  proveedor: '',
  numero_factura: '',
  fecha_compra: '',
  meses_garantia: 0
});

const reiniciarFormulario = () => {
  codigoEditadoManualmente.value = false;
  esEquipoCompartido.value = false;
  formulario.codigo = '';
  formulario.tipo_activo = 'SOBREMESA';
  formulario.marca = '';
  formulario.modelo = '';
  formulario.serial = '';
  formulario.departamento = '';
  formulario.usuario_custodio = '';
  formulario.estado = 'FUNCIONAL';
  formulario.es_rotativo = false;
  formulario.observaciones = '';
  formulario.caracteristicas = {
    procesador: '',
    memoria_ram: '',
    almacenamiento: '',
    direccion_ip: '',
    sistema_operativo: '',
    detalles_adicionales: ''
  };
  formulario.proveedor = '';
  formulario.numero_factura = '';
  formulario.fecha_compra = '';
  formulario.meses_garantia = 0;
};

watch(
  () => propiedades.activoEditar,
  (activo) => {
    if (activo) {
      codigoEditadoManualmente.value = true;
      esEquipoCompartido.value = !activo.usuario_custodio;
      formulario.codigo = activo.codigo || '';
      formulario.tipo_activo = activo.tipo_activo || 'SOBREMESA';
      formulario.marca = activo.marca || '';
      formulario.modelo = activo.modelo || '';
      formulario.serial = activo.serial || '';
      formulario.departamento = activo.departamento || '';
      formulario.usuario_custodio = activo.usuario_custodio || '';
      formulario.estado = activo.estado || 'FUNCIONAL';
      formulario.es_rotativo = Boolean(activo.es_rotativo);
      formulario.observaciones = activo.observaciones || '';
      formulario.caracteristicas = {
        procesador: activo.caracteristicas?.procesador || '',
        memoria_ram: activo.caracteristicas?.memoria_ram || '',
        almacenamiento: activo.caracteristicas?.almacenamiento || '',
        direccion_ip: activo.caracteristicas?.direccion_ip || '',
        sistema_operativo: activo.caracteristicas?.sistema_operativo || '',
        detalles_adicionales: activo.caracteristicas?.detalles_adicionales || ''
      };
      formulario.proveedor = activo.proveedor || '';
      formulario.numero_factura = activo.numero_factura || '';
      formulario.fecha_compra = activo.fecha_compra || '';
      formulario.meses_garantia = Number(activo.meses_garantia || 0);
    } else {
      reiniciarFormulario();
    }
  },
  { immediate: true }
);

watch(
  () => propiedades.modelValue,
  (abierto) => {
    if (abierto) {
      cargarTiposActivos();
      if (!propiedades.activoEditar?.id) {
        codigoEditadoManualmente.value = false;
        sugerirCodigoAutomatico(true);
      }
    }
  }
);

watch(
  () => formulario.tipo_activo,
  () => {
    sugerirCodigoAutomatico(false);
  }
);

watch(esEquipoCompartido, (compartido) => {
  if (compartido) {
    formulario.usuario_custodio = '';
  }
});

const vistaPreviaGarantia = computed(() =>
  calcularEstadoGarantia(formulario.fecha_compra, formulario.meses_garantia)
);

const guardarActivo = async () => {
  guardando.value = true;
  try {
    const esEdicion = Boolean(propiedades.activoEditar?.id);
    const ruta = esEdicion ? `/activos/${propiedades.activoEditar.id}` : '/activos';
    const metodo = esEdicion ? 'PUT' : 'POST';

    const payload = {
      ...formulario,
      codigo: String(formulario.codigo || '').trim().toUpperCase(),
      tipo_activo: String(formulario.tipo_activo || '').trim().toUpperCase(),
      usuario_custodio: esEquipoCompartido.value
        ? null
        : (formulario.usuario_custodio?.trim() || null)
    };

    const respuesta = await peticion(ruta, {
      method: metodo,
      body: payload
    });

    notificaciones.add({
      title: 'Operación Exitosa',
      description: respuesta.mensaje,
      color: 'emerald'
    });

    emitir('guardado');
    emitir('update:modelValue', false);
  } catch (error) {
    const detalle =
      error?.data?.errores?.[0]?.mensaje ||
      error?.data?.mensaje ||
      'No se pudo guardar el activo.';
    notificaciones.add({
      title: 'Error de Validación',
      description: detalle,
      color: 'rose'
    });
  } finally {
    guardando.value = false;
  }
};
</script>

<template>
  <UModal
    :model-value="modelValue"
    :ui="{ width: 'sm:max-w-3xl' }"
    @update:model-value="emitir('update:modelValue', $event)"
  >
    <UCard>
      <template #header>
        <div class="flex items-center justify-between">
          <div>
            <h3 class="text-lg font-bold text-zinc-950 dark:text-white">
              {{ activoEditar ? `Editar Activo ${activoEditar.codigo}` : 'Registrar Nuevo Activo Informático' }}
            </h3>
            <p class="text-xs text-zinc-500 dark:text-zinc-400">
              Ficha técnica de hardware y control ligero de garantía
            </p>
          </div>
          <UButton
            color="gray"
            variant="ghost"
            icon="i-heroicons-x-mark"
            @click="emitir('update:modelValue', false)"
          />
        </div>
      </template>

      <form class="space-y-5" @submit.prevent="guardarActivo">
        <!-- Sección 1: Identificación y Custodia -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <UFormGroup label="Tipo de Activo" required>
            <div class="relative">
              <div class="flex gap-1">
                <UInput
                  v-model="formulario.tipo_activo"
                  placeholder="Selecciona o escribe (ej: ACCESS POINT)..."
                  class="uppercase flex-1"
                  @focus="menuTiposAbierto = true"
                  @input="formulario.tipo_activo = formulario.tipo_activo.toUpperCase(); menuTiposAbierto = true"
                  @blur="cerrarMenuTiposConRetardo"
                />
                <UButton
                  type="button"
                  color="gray"
                  variant="soft"
                  icon="i-heroicons-chevron-down"
                  aria-label="Mostrar categorías"
                  @mousedown.prevent="menuTiposAbierto = !menuTiposAbierto"
                />
              </div>

              <div
                v-if="menuTiposAbierto"
                class="absolute left-0 right-0 mt-1 z-50 max-h-48 overflow-y-auto rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 shadow-lg py-1"
              >
                <button
                  v-for="tipo in tiposFiltradosCombobox"
                  :key="tipo"
                  type="button"
                  class="w-full text-left px-3 py-1.5 text-xs font-medium hover:bg-cobalto-50 dark:hover:bg-cobalto-500/20 text-zinc-800 dark:text-zinc-200 flex items-center justify-between"
                  @mousedown.prevent="seleccionarTipoCombobox(tipo)"
                >
                  <span>{{ tipo }}</span>
                  <UIcon
                    v-if="formulario.tipo_activo === tipo"
                    name="i-heroicons-check"
                    class="w-3.5 h-3.5 text-cobalto-500"
                  />
                </button>
              </div>
            </div>
          </UFormGroup>

          <UFormGroup label="Código Único (QR)" required>
            <div class="flex gap-1.5">
              <UInput
                v-model="formulario.codigo"
                placeholder="Ej: UPS-001, V-01"
                class="uppercase flex-1 font-mono"
                @input="codigoEditadoManualmente = true"
              />
              <UButton
                v-if="!activoEditar?.id"
                type="button"
                color="gray"
                variant="soft"
                icon="i-heroicons-sparkles"
                title="Sugerir código automático"
                @click="codigoEditadoManualmente = false; sugerirCodigoAutomatico(true)"
              />
            </div>
          </UFormGroup>

          <UFormGroup label="Estado Operativo" required>
            <USelect v-model="formulario.estado" :options="estadosActivo" />
          </UFormGroup>

          <UFormGroup label="Marca" required>
            <UInput v-model="formulario.marca" placeholder="Ej: HP, VIT, Dell, Lenovo" />
          </UFormGroup>

          <UFormGroup label="Modelo" required>
            <UInput v-model="formulario.modelo" placeholder="Ej: ProBook 450 G8" />
          </UFormGroup>

          <UFormGroup label="Número de Serial">
            <UInput v-model="formulario.serial" placeholder="Serial de fábrica" />
          </UFormGroup>

          <UFormGroup label="Departamento Asignado" required>
            <UInput v-model="formulario.departamento" placeholder="Ej: Administración, Laboratorio IT" />
          </UFormGroup>

          <UFormGroup label="Usuario Custodio (Opcional)">
            <UInput
              v-model="formulario.usuario_custodio"
              :disabled="esEquipoCompartido"
              :placeholder="esEquipoCompartido ? 'Uso Compartido (Área)' : 'Nombre del responsable'"
            />
            <div class="mt-2">
              <UCheckbox
                v-model="esEquipoCompartido"
                label="Equipo compartido / Infraestructura de área"
              />
            </div>
          </UFormGroup>

          <UFormGroup label="¿Equipo Rotativo (Préstamos)?">
            <div class="pt-2">
              <UCheckbox
                v-model="formulario.es_rotativo"
                label="Habilitar para préstamos temporales"
              />
            </div>
          </UFormGroup>
        </div>

        <!-- Sección 2: Características Técnicas -->
        <div class="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 space-y-3">
          <p class="text-xs font-bold uppercase tracking-wider text-cobalto-600 dark:text-cobalto-400">
            Especificaciones Técnicas (Hardware / Red)
          </p>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <UFormGroup label="Procesador (CPU)">
              <UInput v-model="formulario.caracteristicas.procesador" placeholder="Ej: Intel Core i5 11va Gen" />
            </UFormGroup>
            <UFormGroup label="Memoria RAM">
              <UInput v-model="formulario.caracteristicas.memoria_ram" placeholder="Ej: 16 GB DDR4" />
            </UFormGroup>
            <UFormGroup label="Almacenamiento">
              <UInput v-model="formulario.caracteristicas.almacenamiento" placeholder="Ej: SSD NVMe 512 GB" />
            </UFormGroup>
            <UFormGroup label="Sistema Operativo">
              <UInput v-model="formulario.caracteristicas.sistema_operativo" placeholder="Ej: Windows 11 Pro" />
            </UFormGroup>
            <UFormGroup label="Dirección IP (Impresoras/Servidores)">
              <UInput v-model="formulario.caracteristicas.direccion_ip" placeholder="Ej: 192.168.10.45" />
            </UFormGroup>
            <UFormGroup label="Detalles Adicionales">
              <UInput v-model="formulario.caracteristicas.detalles_adicionales" placeholder="Pulgadas, puertos, tóner..." />
            </UFormGroup>
          </div>
        </div>

        <!-- Sección 3: Módulo 6 - Control Ligero de Garantías -->
        <div class="p-4 rounded-xl bg-cobalto-50/60 dark:bg-cobalto-500/10 border border-cobalto-200 dark:border-cobalto-500/30 space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs font-bold uppercase tracking-wider text-cobalto-600 dark:text-cobalto-400">
              Módulo 6: Control Ligero de Garantía
            </p>
            <UBadge :color="vistaPreviaGarantia.color_insignia" variant="subtle" size="xs">
              {{ vistaPreviaGarantia.etiqueta_texto }}
            </UBadge>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <UFormGroup label="Proveedor">
              <UInput v-model="formulario.proveedor" placeholder="Empresa proveedora" />
            </UFormGroup>
            <UFormGroup label="Fecha de Compra">
              <UInput v-model="formulario.fecha_compra" type="date" />
            </UFormGroup>
            <UFormGroup label="Meses de Garantía">
              <UInput v-model.number="formulario.meses_garantia" type="number" min="0" />
            </UFormGroup>
            <UFormGroup label="N° Factura (Opcional)">
              <UInput v-model="formulario.numero_factura" placeholder="Ej: FAC-00412" />
            </UFormGroup>
          </div>
        </div>

        <div class="flex justify-end gap-3 pt-2">
          <UButton
            color="gray"
            variant="ghost"
            label="Cancelar"
            @click="emitir('update:modelValue', false)"
          />
          <UButton
            type="submit"
            color="primary"
            icon="i-heroicons-check"
            :loading="guardando"
            :label="activoEditar ? 'Guardar Cambios' : 'Registrar Activo'"
          />
        </div>
      </form>
    </UCard>
  </UModal>
</template>

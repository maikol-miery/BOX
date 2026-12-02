<script setup>
const { peticion } = usarApi();
const { tienePermiso, esAdmin } = usarSesion();
const notificaciones = useToast();

const cargando = ref(false);
const listaActivos = ref([]);
const busqueda = ref('');
const filtroTipo = ref('');
const filtroEstado = ref('');

const modalFormulario = ref(false);
const modalHojaVida = ref(false);
const modalEliminarActivo = ref(false);
const activoSeleccionado = ref(null);
const activoAEliminar = ref(null);
const passwordAdminEliminar = ref('');
const eliminandoActivo = ref(false);
const pestanaActiva = ref(0);

const pestanasInventario = [
  { label: 'Activos Informáticos (Con QR)', icon: 'i-heroicons-qr-code' },
  { label: 'Consumibles y Cableado (Por Stock)', icon: 'i-heroicons-squares-plus' }
];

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

const tiposActivo = ref([
  { label: 'Todos los tipos', value: '' },
  ...tiposActivoBase.map((t) => ({ label: t, value: t }))
]);

const cargarTiposFiltro = async () => {
  try {
    const res = await peticion('/activos/tipos');
    if (Array.isArray(res?.datos)) {
      tiposActivo.value = [
        { label: 'Todos los tipos', value: '' },
        ...res.datos.map((t) => ({ label: t, value: t }))
      ];
    }
  } catch {
    // Mantiene la lista base
  }
};

const estadosActivo = [
  { label: 'Todos los estados', value: '' },
  { label: 'FUNCIONAL', value: 'FUNCIONAL' },
  { label: 'MANTENIMIENTO', value: 'MANTENIMIENTO' },
  { label: 'DAÑADO', value: 'DAÑADO' },
  { label: 'DESINCORPORADO', value: 'DESINCORPORADO' }
];

const columnasTabla = [
  { key: 'codigo', label: 'Código QR' },
  { key: 'equipo', label: 'Activo / Especificaciones' },
  { key: 'custodio', label: 'Departamento y Custodio' },
  { key: 'garantia', label: 'Semáforo Garantía' },
  { key: 'estado', label: 'Estado' },
  { key: 'acciones', label: 'Acciones' }
];

const cargarActivos = async () => {
  cargando.value = true;
  try {
    const parametros = new URLSearchParams();
    if (busqueda.value) parametros.set('busqueda', busqueda.value);
    if (filtroTipo.value) parametros.set('tipo_activo', filtroTipo.value);
    if (filtroEstado.value) parametros.set('estado', filtroEstado.value);

    const respuesta = await peticion(
      `/activos?${parametros.toString()}`
    );
    listaActivos.value = respuesta.datos;
  } catch (error) {
    notificaciones.add({
      title: 'Error al cargar inventario',
      description: 'Verifica que el servidor Backend esté en ejecución.',
      color: 'rose'
    });
  } finally {
    cargando.value = false;
  }
};

const abrirCreacion = () => {
  activoSeleccionado.value = null;
  modalFormulario.value = true;
};

const abrirEdicion = (activo) => {
  activoSeleccionado.value = activo;
  modalFormulario.value = true;
};

const abrirEliminarActivo = (activo) => {
  activoAEliminar.value = activo;
  passwordAdminEliminar.value = '';
  modalEliminarActivo.value = true;
};

const confirmarEliminarActivo = async () => {
  if (!activoAEliminar.value || !passwordAdminEliminar.value) return;
  eliminandoActivo.value = true;
  try {
    const res = await peticion(`/activos/${activoAEliminar.value.id}`, {
      method: 'DELETE',
      body: {
        password: passwordAdminEliminar.value
      }
    });
    notificaciones.add({
      title: 'Activo Eliminado',
      description: res.mensaje,
      color: 'emerald'
    });
    modalEliminarActivo.value = false;
    activoAEliminar.value = null;
    passwordAdminEliminar.value = '';
    await cargarActivos();
  } catch (error) {
    notificaciones.add({
      title: 'No se pudo eliminar',
      description: error?.data?.mensaje || 'Contraseña de administrador incorrecta o error al eliminar.',
      color: 'rose'
    });
  } finally {
    eliminandoActivo.value = false;
  }
};

const abrirHojaVida = async (codigo) => {
  try {
    const respuesta = await peticion(
      `/activos/codigo/${encodeURIComponent(codigo)}`
    );
    activoSeleccionado.value = respuesta.datos;
    modalHojaVida.value = true;
  } catch {
    notificaciones.add({
      title: 'Error',
      description: 'No se pudo obtener la hoja de vida completa.',
      color: 'rose'
    });
  }
};

watch([busqueda, filtroTipo, filtroEstado], () => {
  cargarActivos();
});

onMounted(() => {
  cargarTiposFiltro();
  cargarActivos();
});
</script>

<template>
  <div class="space-y-6">
    <!-- Encabezado -->
    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h1 class="text-2xl font-extrabold text-zinc-950 dark:text-white tracking-tight">
          Parque Informático y Hoja de Vida
        </h1>
        <p class="text-sm text-zinc-500 dark:text-zinc-400">
          Gestión integral de activos, especificaciones técnicas, etiquetas QR y semáforo de garantías
        </p>
      </div>

      <div v-if="pestanaActiva === 0" class="flex flex-wrap gap-2">
        <UButton
          to="/activos/etiquetas"
          color="gray"
          variant="soft"
          icon="i-heroicons-printer"
          label="Imprimir Etiquetas QR"
        />
        <UButton
          v-if="tienePermiso('activos', 'editar')"
          color="primary"
          icon="i-heroicons-plus"
          label="Registrar Activo"
          @click="abrirCreacion"
        />
      </div>
    </div>

    <!-- Pestañas principales -->
    <UTabs v-model="pestanaActiva" :items="pestanasInventario" />

    <div v-if="pestanaActiva === 0" class="space-y-6">
      <!-- Barra de Filtros -->
    <UCard>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <UInput
          v-model="busqueda"
          icon="i-heroicons-magnifying-glass"
          placeholder="Buscar por código (V-01), custodio, marca o departamento..."
        />
        <USelect
          v-model="filtroTipo"
          :options="tiposActivo"
          option-attribute="label"
          value-attribute="value"
        />
        <USelect
          v-model="filtroEstado"
          :options="estadosActivo"
          option-attribute="label"
          value-attribute="value"
        />
      </div>
    </UCard>

    <!-- Tabla Estática de Alta Precisión Operativa -->
    <UCard :ui="{ body: { padding: 'p-0' } }">
      <UTable
        :rows="listaActivos"
        :columns="columnasTabla"
        :loading="cargando"
        :empty-state="{
          icon: 'i-heroicons-computer-desktop',
          label: 'No se encontraron activos informáticos con los filtros seleccionados.'
        }"
      >
        <template #codigo-data="{ row }">
          <div class="flex items-center gap-2">
            <UBadge color="primary" variant="solid" size="md" class="font-mono font-bold">
              {{ row.codigo }}
            </UBadge>
            <UBadge v-if="row.es_rotativo" color="primary" variant="subtle" size="xs">
              Rotativo
            </UBadge>
          </div>
        </template>

        <template #equipo-data="{ row }">
          <div>
            <p class="font-bold text-zinc-950 dark:text-white text-sm">
              {{ row.tipo_activo }} — {{ row.marca }} {{ row.modelo }}
            </p>
            <p class="text-xs text-zinc-500 dark:text-zinc-400">
              <span v-if="row.caracteristicas?.procesador">{{ row.caracteristicas.procesador }} • </span>
              <span v-if="row.caracteristicas?.memoria_ram">{{ row.caracteristicas.memoria_ram }} • </span>
              <span v-if="row.caracteristicas?.almacenamiento">{{ row.caracteristicas.almacenamiento }}</span>
              <span v-if="row.caracteristicas?.direccion_ip">IP: {{ row.caracteristicas.direccion_ip }}</span>
            </p>
          </div>
        </template>

        <template #custodio-data="{ row }">
          <div>
            <p v-if="row.usuario_custodio" class="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {{ row.usuario_custodio }}
            </p>
            <UBadge v-else color="gray" variant="subtle" size="xs">
              Uso Compartido (Área)
            </UBadge>
            <p class="text-xs text-cobalto-600 dark:text-cobalto-400 mt-0.5">{{ row.departamento }}</p>
          </div>
        </template>

        <template #garantia-data="{ row }">
          <ComunInsigniaGarantia
            :fecha-compra="row.fecha_compra"
            :meses-garantia="row.meses_garantia"
          />
        </template>

        <template #estado-data="{ row }">
          <UBadge
            :color="
              row.estado === 'FUNCIONAL'
                ? 'emerald'
                : row.estado === 'MANTENIMIENTO'
                  ? 'amber'
                  : row.estado === 'DAÑADO'
                    ? 'rose'
                    : 'slate'
            "
            variant="subtle"
          >
            {{ row.estado }}
          </UBadge>
        </template>

        <template #acciones-data="{ row }">
          <div class="flex items-center gap-1.5">
            <UButton
              :to="'/activos/' + encodeURIComponent(row.codigo)"
              size="xs"
              color="primary"
              variant="soft"
              icon="i-heroicons-identification"
              label="Hoja de Vida"
            />
            <UButton
              v-if="tienePermiso('activos', 'editar')"
              size="xs"
              color="gray"
              variant="ghost"
              icon="i-heroicons-pencil-square"
              @click="abrirEdicion(row)"
            />
            <UButton
              v-if="esAdmin"
              size="xs"
              color="rose"
              variant="ghost"
              icon="i-heroicons-trash"
              title="Eliminar definitivamente"
              @click="abrirEliminarActivo(row)"
            />
          </div>
        </template>
      </UTable>
    </UCard>
    </div>

    <ActivosPanelConsumibles v-else />

    <!-- Modales -->
    <ActivosModalFormularioActivo
      v-model="modalFormulario"
      :activo-editar="activoSeleccionado"
      @guardado="() => { cargarActivos(); cargarTiposFiltro(); }"
    />

    <ActivosModalHojaVidaActivo
      v-model="modalHojaVida"
      :activo="activoSeleccionado"
    />

    <!-- Modal: Confirmar Eliminación Definitiva (Solo ADMIN + Contraseña) -->
    <UModal v-model="modalEliminarActivo">
      <UCard v-if="activoAEliminar">
        <template #header>
          <div class="flex items-center gap-2 text-rose-600 dark:text-rose-400">
            <UIcon name="i-heroicons-exclamation-triangle" class="w-5 h-5" />
            <h3 class="font-bold">Eliminar Activo Definitivamente</h3>
          </div>
        </template>

        <form class="space-y-4" @submit.prevent="confirmarEliminarActivo">
          <div class="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/60 text-xs space-y-1.5 text-rose-800 dark:text-rose-200">
            <p class="font-bold text-sm">
              {{ activoAEliminar.codigo }} — {{ activoAEliminar.tipo_activo }} {{ activoAEliminar.marca }} {{ activoAEliminar.modelo }}
            </p>
            <p>
              <strong>Advertencia crítica:</strong> esta acción es irreversible y eliminará permanentemente el activo junto con toda su hoja de vida e historial asociado.
            </p>
            <p class="text-rose-700 dark:text-rose-300">
              Si solo deseas sacarlo de circulación conservando el historial, te sugerimos cambiar su estado a <strong>DESINCORPORADO</strong> desde Editar.
            </p>
          </div>

          <UFormGroup label="Contraseña actual de Administrador" required>
            <UInput
              v-model="passwordAdminEliminar"
              type="password"
              placeholder="Ingresa tu contraseña para confirmar"
              icon="i-heroicons-lock-closed"
            />
          </UFormGroup>

          <div class="flex justify-end gap-2">
            <UButton color="gray" variant="ghost" label="Cancelar" @click="modalEliminarActivo = false" />
            <UButton
              type="submit"
              color="rose"
              icon="i-heroicons-trash"
              label="Confirmar Eliminación"
              :disabled="!passwordAdminEliminar"
              :loading="eliminandoActivo"
            />
          </div>
        </form>
      </UCard>
    </UModal>
  </div>
</template>

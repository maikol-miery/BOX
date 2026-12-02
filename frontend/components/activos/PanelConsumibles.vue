<script setup>
const { peticion } = usarApi();
const { tienePermiso } = usarSesion();
const notificaciones = useToast();

const cargando = ref(false);
const guardando = ref(false);
const listaConsumibles = ref([]);

const busqueda = ref('');
const filtroCategoria = ref('');
const filtroMedida = ref('');

const modalNuevoConsumible = ref(false);
const modalMovimiento = ref(false);
const modalHistorial = ref(false);
const skuEditadoManualmente = ref(false);
const skusExistentes = ref([]);

const consumibleSeleccionado = ref(null);
const historialMovimientos = ref([]);

const categoriasFiltro = [
  { label: 'Todas las categorías', value: '' },
  { label: 'CABLEADO', value: 'CABLEADO' },
  { label: 'ENERGIA', value: 'ENERGIA' },
  { label: 'VIDEO', value: 'VIDEO' },
  { label: 'INSUMOS', value: 'INSUMOS' }
];

const categoriasCrear = ['CABLEADO', 'ENERGIA', 'VIDEO', 'INSUMOS'];

const medidasFiltro = [
  { label: 'Todas las medidas', value: '' },
  { label: 'PEQUEÑO (<= 2m)', value: 'PEQUEÑO (<= 2m)' },
  { label: 'MEDIANO (<= 5m)', value: 'MEDIANO (<= 5m)' },
  { label: 'GRANDE (> 5m)', value: 'GRANDE (> 5m)' },
  { label: 'N/A', value: 'N/A' }
];

const medidasCrear = ['PEQUEÑO (<= 2m)', 'MEDIANO (<= 5m)', 'GRANDE (> 5m)', 'N/A'];

const formularioNuevo = reactive({
  sku: '',
  nombre: '',
  categoria: 'CABLEADO',
  clasificacion_medida: 'PEQUEÑO (<= 2m)',
  stock_disponible: 0,
  stock_minimo: 5,
  ubicacion: 'Laboratorio IT'
});

const formularioMovimiento = reactive({
  tipo_movimiento: 'ENTRADA',
  cantidad: 1,
  departamento_o_responsable: '',
  observacion: ''
});

const etiquetasMovimiento = {
  ENTRADA: { titulo: 'Registrar Entrada de Stock', boton: 'Sumar Stock', color: 'emerald' },
  SALIDA: { titulo: 'Registrar Salida / Consumo', boton: 'Descontar Stock', color: 'amber' },
  PRESTAMO: { titulo: 'Prestar Consumible / Cable', boton: 'Registrar Préstamo', color: 'primary' },
  DEVOLUCION: { titulo: 'Devolver a Laboratorio', boton: 'Registrar Devolución', color: 'emerald' },
  AJUSTE: { titulo: 'Ajustar Stock (Conteo Físico)', boton: 'Aplicar Ajuste', color: 'gray' }
};

const cargarConsumibles = async () => {
  cargando.value = true;
  try {
    const params = new URLSearchParams();
    if (busqueda.value) params.set('busqueda', busqueda.value);
    if (filtroCategoria.value) params.set('categoria', filtroCategoria.value);
    if (filtroMedida.value) params.set('clasificacion_medida', filtroMedida.value);

    const res = await peticion(`/consumibles?${params.toString()}`);
    listaConsumibles.value = res.datos || [];
  } catch {
    notificaciones.add({
      title: 'Error',
      description: 'No se pudo cargar el inventario de consumibles.',
      color: 'rose'
    });
  } finally {
    cargando.value = false;
  }
};

const abrirNuevoConsumible = async () => {
  skuEditadoManualmente.value = false;
  formularioNuevo.sku = '';
  formularioNuevo.nombre = '';
  formularioNuevo.categoria = 'CABLEADO';
  formularioNuevo.clasificacion_medida = 'PEQUEÑO (<= 2m)';
  formularioNuevo.stock_disponible = 0;
  formularioNuevo.stock_minimo = 5;
  formularioNuevo.ubicacion = 'Laboratorio IT';
  modalNuevoConsumible.value = true;

  try {
    const res = await peticion('/consumibles/skus');
    skusExistentes.value = Array.isArray(res?.datos) ? res.datos : [];
  } catch {
    skusExistentes.value = listaConsumibles.value.map((c) => String(c.sku || '').toUpperCase());
  }
  generarSkuAutomatico(true);
};

const PREFIJOS_CATEGORIA_SKU = {
  CABLEADO: 'CAB',
  ENERGIA: 'PWR',
  VIDEO: 'VID',
  INSUMOS: 'INS'
};

const SIGLAS_PALABRA_CLAVE = [
  { patron: /\bUTP\b/i, sigla: 'UTP' },
  { patron: /\bHDMI\b/i, sigla: 'HDMI' },
  { patron: /\bVGA\b/i, sigla: 'VGA' },
  { patron: /\b(DP|DISPLAY\s*PORT)\b/i, sigla: 'DP' },
  { patron: /\bDVI\b/i, sigla: 'DVI' },
  { patron: /\bRJ45\b/i, sigla: 'RJ45' },
  { patron: /\bRJ11\b/i, sigla: 'RJ11' },
  { patron: /\bUSB\b/i, sigla: 'USB' },
  { patron: /\b(PWR|PODER|CORRIENTE|AC)\b/i, sigla: 'PWR' },
  { patron: /\b(FIBRA|FIBER|OPTICA)\b/i, sigla: 'FBR' },
  { patron: /\bCOAXIAL\b/i, sigla: 'COX' },
  { patron: /\bPATCH\b/i, sigla: 'PAT' },
  { patron: /\bREGLETA\b/i, sigla: 'RGL' },
  { patron: /\bADAPTADOR\b/i, sigla: 'ADP' }
];

const SUFIJOS_MEDIDA_SKU = {
  'PEQUEÑO (<= 2m)': 'P',
  'MEDIANO (<= 5m)': 'M',
  'GRANDE (> 5m)': 'G'
};

const extraerPalabraClaveSku = (nombre) => {
  const texto = String(nombre || '').trim();
  if (!texto) return 'GEN';

  for (const item of SIGLAS_PALABRA_CLAVE) {
    if (item.patron.test(texto)) return item.sigla;
  }

  const palabrasIgnoradas = new Set([
    'DE', 'DEL', 'LA', 'EL', 'LOS', 'LAS', 'CON', 'PARA', 'POR', 'UN', 'UNA', 'Y', 'O', 'EN', 'A', 'CABLE', 'CABLES', 'RED'
  ]);
  const palabras = texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

  const principal = palabras.find((p) => !palabrasIgnoradas.has(p)) || palabras[0] || 'GEN';
  if (principal.length <= 4 && /\d/.test(principal)) return principal;
  return principal.slice(0, 3);
};

const generarSkuAutomatico = (forzar = false) => {
  if (skuEditadoManualmente.value && !forzar) return;

  const categoria = String(formularioNuevo.categoria || '').trim().toUpperCase();
  const baseCategoria =
    PREFIJOS_CATEGORIA_SKU[categoria] ||
    categoria.replace(/[^A-Z0-9]/g, '').slice(0, 3) ||
    'CON';

  const palabraClave = extraerPalabraClaveSku(formularioNuevo.nombre);
  const sufijoMedida = SUFIJOS_MEDIDA_SKU[formularioNuevo.clasificacion_medida] || '';
  const skuBase = sufijoMedida
    ? `${baseCategoria}-${palabraClave}-${sufijoMedida}`
    : `${baseCategoria}-${palabraClave}`;

  const conjuntoExistentes = new Set(
    (skusExistentes.value.length
      ? skusExistentes.value
      : listaConsumibles.value.map((c) => String(c.sku || '').toUpperCase()))
  );

  if (!conjuntoExistentes.has(skuBase)) {
    formularioNuevo.sku = skuBase;
    return;
  }

  let contador = 2;
  while (conjuntoExistentes.has(`${skuBase}-${contador}`)) {
    contador += 1;
  }
  formularioNuevo.sku = `${skuBase}-${contador}`;
};

watch(
  [
    () => formularioNuevo.categoria,
    () => formularioNuevo.nombre,
    () => formularioNuevo.clasificacion_medida
  ],
  () => {
    if (modalNuevoConsumible.value) {
      generarSkuAutomatico(false);
    }
  }
);

const guardarNuevoConsumible = async () => {
  guardando.value = true;
  try {
    const res = await peticion('/consumibles', {
      method: 'POST',
      body: {
        ...formularioNuevo,
        sku: formularioNuevo.sku.trim().toUpperCase()
      }
    });
    notificaciones.add({
      title: 'Consumible Registrado',
      description: res.mensaje,
      color: 'emerald'
    });
    modalNuevoConsumible.value = false;
    await cargarConsumibles();
  } catch (error) {
    notificaciones.add({
      title: 'Error de Validación',
      description: error?.data?.errores?.[0]?.mensaje || error?.data?.mensaje || 'No se pudo registrar el consumible.',
      color: 'rose'
    });
  } finally {
    guardando.value = false;
  }
};

const abrirMovimiento = (consumible, tipo) => {
  consumibleSeleccionado.value = consumible;
  formularioMovimiento.tipo_movimiento = tipo;
  formularioMovimiento.cantidad = tipo === 'AJUSTE' ? Number(consumible.stock_disponible) : 1;
  formularioMovimiento.departamento_o_responsable = '';
  formularioMovimiento.observacion = '';
  modalMovimiento.value = true;
};

const guardarMovimiento = async () => {
  if (!consumibleSeleccionado.value) return;
  guardando.value = true;
  try {
    const res = await peticion(`/consumibles/${consumibleSeleccionado.value.id}/movimientos`, {
      method: 'POST',
      body: formularioMovimiento
    });
    notificaciones.add({
      title: 'Stock Actualizado',
      description: res.mensaje,
      color: 'emerald'
    });
    modalMovimiento.value = false;
    await cargarConsumibles();
  } catch (error) {
    notificaciones.add({
      title: 'Error en Movimiento',
      description: error?.data?.errores?.[0]?.mensaje || error?.data?.mensaje || 'No se pudo registrar el movimiento.',
      color: 'rose'
    });
  } finally {
    guardando.value = false;
  }
};

const verHistorial = async (consumible) => {
  consumibleSeleccionado.value = consumible;
  historialMovimientos.value = [];
  modalHistorial.value = true;
  try {
    const res = await peticion(`/consumibles/${consumible.id}/movimientos`);
    historialMovimientos.value = res.datos || [];
  } catch {
    notificaciones.add({
      title: 'Error',
      description: 'No se pudo cargar el historial de movimientos.',
      color: 'rose'
    });
  }
};

watch([busqueda, filtroCategoria, filtroMedida], () => {
  cargarConsumibles();
});

onMounted(() => {
  cargarConsumibles();
});
</script>

<template>
  <div class="space-y-4">
    <!-- Filtros y Botón Nuevo Consumible -->
    <UCard>
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 flex-1">
          <UInput
            v-model="busqueda"
            icon="i-heroicons-magnifying-glass"
            placeholder="Buscar por SKU, nombre o ubicación..."
          />
          <USelect
            v-model="filtroCategoria"
            :options="categoriasFiltro"
            option-attribute="label"
            value-attribute="value"
          />
          <USelect
            v-model="filtroMedida"
            :options="medidasFiltro"
            option-attribute="label"
            value-attribute="value"
          />
        </div>

        <UButton
          v-if="tienePermiso('activos', 'editar')"
          color="primary"
          icon="i-heroicons-plus"
          label="Nuevo Consumible"
          @click="abrirNuevoConsumible"
        />
      </div>
    </UCard>

    <!-- Tabla de Consumibles por Stock -->
    <UCard :ui="{ body: { padding: 'p-0' } }">
      <div class="overflow-x-auto">
        <table class="w-full text-left text-sm">
          <thead>
            <tr class="border-b border-zinc-200 dark:border-zinc-800 text-xs uppercase text-cobalto-600 dark:text-cobalto-400">
              <th class="py-3 px-4">SKU</th>
              <th class="py-3 px-4">Descripción</th>
              <th class="py-3 px-4">Clasificación / Medida</th>
              <th class="py-3 px-4">Ubicación</th>
              <th class="py-3 px-4">Disponible</th>
              <th class="py-3 px-4">En Préstamo</th>
              <th class="py-3 px-4 text-right">Acciones Rápidas</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-zinc-200 dark:divide-zinc-800">
            <tr v-if="cargando">
              <td colspan="7" class="py-8 text-center text-zinc-500 dark:text-zinc-400">
                Cargando consumibles...
              </td>
            </tr>
            <tr v-else-if="!listaConsumibles.length">
              <td colspan="7" class="py-8 text-center text-zinc-500 dark:text-zinc-400">
                No hay consumibles o cables registrados con los filtros seleccionados.
              </td>
            </tr>
            <tr v-for="item in listaConsumibles" :key="item.id">
              <td class="py-3 px-4">
                <UBadge color="gray" variant="solid" class="font-mono font-bold">
                  {{ item.sku }}
                </UBadge>
              </td>
              <td class="py-3 px-4">
                <p class="font-bold text-zinc-950 dark:text-white">{{ item.nombre }}</p>
                <p class="text-xs text-cobalto-600 dark:text-cobalto-400">{{ item.categoria }}</p>
              </td>
              <td class="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                {{ item.clasificacion_medida }}
              </td>
              <td class="py-3 px-4 text-xs text-zinc-600 dark:text-zinc-300">
                {{ item.ubicacion }}
              </td>
              <td class="py-3 px-4">
                <div class="flex items-center gap-2">
                  <span class="text-base font-extrabold text-zinc-950 dark:text-white">
                    {{ item.stock_disponible }}
                  </span>
                  <UBadge
                    v-if="item.stock_disponible <= item.stock_minimo"
                    :color="item.stock_disponible === 0 ? 'rose' : 'amber'"
                    variant="subtle"
                    size="xs"
                  >
                    {{ item.stock_disponible === 0 ? 'AGOTADO' : `BAJO (mín. ${item.stock_minimo})` }}
                  </UBadge>
                  <UBadge v-else color="emerald" variant="subtle" size="xs">
                    ÓPTIMO
                  </UBadge>
                </div>
              </td>
              <td class="py-3 px-4">
                <UBadge
                  :color="item.stock_prestado > 0 ? 'primary' : 'gray'"
                  variant="subtle"
                >
                  {{ item.stock_prestado }}
                </UBadge>
              </td>
              <td class="py-3 px-4">
                <div class="flex flex-wrap items-center justify-end gap-1.5">
                  <template v-if="tienePermiso('activos', 'editar')">
                    <UButton
                      size="xs"
                      color="emerald"
                      variant="soft"
                      label="+ Entrada"
                      @click="abrirMovimiento(item, 'ENTRADA')"
                    />
                    <UButton
                      size="xs"
                      color="amber"
                      variant="soft"
                      label="- Salida"
                      :disabled="item.stock_disponible <= 0"
                      @click="abrirMovimiento(item, 'SALIDA')"
                    />
                    <UButton
                      size="xs"
                      color="primary"
                      variant="soft"
                      label="Prestar"
                      :disabled="item.stock_disponible <= 0"
                      @click="abrirMovimiento(item, 'PRESTAMO')"
                    />
                    <UButton
                      v-if="item.stock_prestado > 0"
                      size="xs"
                      color="emerald"
                      variant="outline"
                      label="Devolver"
                      @click="abrirMovimiento(item, 'DEVOLUCION')"
                    />
                    <UButton
                      size="xs"
                      color="gray"
                      variant="soft"
                      label="Ajustar"
                      @click="abrirMovimiento(item, 'AJUSTE')"
                    />
                  </template>
                  <UButton
                    size="xs"
                    color="gray"
                    variant="ghost"
                    icon="i-heroicons-clock"
                    title="Ver historial de movimientos"
                    @click="verHistorial(item)"
                  />
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </UCard>

    <!-- Modal: Nuevo Consumible -->
    <UModal v-model="modalNuevoConsumible">
      <UCard>
        <template #header>
          <h3 class="font-bold text-zinc-950 dark:text-white">
            Registrar Nuevo Consumible o Cable
          </h3>
        </template>

        <form class="space-y-4" @submit.prevent="guardarNuevoConsumible">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <UFormGroup label="SKU / Código" required>
              <div class="flex gap-1.5">
                <UInput
                  v-model="formularioNuevo.sku"
                  placeholder="Ej: CAB-UTP-P"
                  class="uppercase font-mono flex-1"
                  @input="skuEditadoManualmente = true"
                />
                <UButton
                  type="button"
                  color="gray"
                  variant="soft"
                  icon="i-heroicons-sparkles"
                  title="Regenerar SKU automáticamente"
                  @click="skuEditadoManualmente = false; generarSkuAutomatico(true)"
                />
              </div>
            </UFormGroup>

            <UFormGroup label="Categoría" required>
              <USelect v-model="formularioNuevo.categoria" :options="categoriasCrear" />
            </UFormGroup>

            <UFormGroup label="Nombre / Descripción" required class="sm:col-span-2">
              <UInput v-model="formularioNuevo.nombre" placeholder="Ej: Cable de Red UTP Cat6" />
            </UFormGroup>

            <UFormGroup label="Clasificación / Medida" required>
              <USelect v-model="formularioNuevo.clasificacion_medida" :options="medidasCrear" />
            </UFormGroup>

            <UFormGroup label="Ubicación" required>
              <UInput v-model="formularioNuevo.ubicacion" placeholder="Laboratorio IT" />
            </UFormGroup>

            <UFormGroup label="Cantidad Inicial en Stock" required>
              <UInput v-model.number="formularioNuevo.stock_disponible" type="number" min="0" />
            </UFormGroup>

            <UFormGroup label="Stock Mínimo (Alerta)" required>
              <UInput v-model.number="formularioNuevo.stock_minimo" type="number" min="0" />
            </UFormGroup>
          </div>

          <div class="flex justify-end gap-2">
            <UButton color="gray" variant="ghost" label="Cancelar" @click="modalNuevoConsumible = false" />
            <UButton type="submit" color="primary" label="Guardar Consumible" :loading="guardando" />
          </div>
        </form>
      </UCard>
    </UModal>

    <!-- Modal: Movimiento Rápido de Stock -->
    <UModal v-model="modalMovimiento">
      <UCard v-if="consumibleSeleccionado">
        <template #header>
          <h3 class="font-bold text-zinc-950 dark:text-white">
            {{ etiquetasMovimiento[formularioMovimiento.tipo_movimiento].titulo }} — {{ consumibleSeleccionado.sku }}
          </h3>
        </template>

        <form class="space-y-4" @submit.prevent="guardarMovimiento">
          <div class="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-950/70 border border-zinc-200 dark:border-zinc-800 text-xs space-y-1">
            <p class="font-bold text-zinc-950 dark:text-white">{{ consumibleSeleccionado.nombre }}</p>
            <p class="text-zinc-500 dark:text-zinc-400">
              Disponible: <strong class="text-zinc-950 dark:text-white">{{ consumibleSeleccionado.stock_disponible }}</strong> ·
              En préstamo: <strong class="text-zinc-950 dark:text-white">{{ consumibleSeleccionado.stock_prestado }}</strong>
            </p>
          </div>

          <UFormGroup
            :label="formularioMovimiento.tipo_movimiento === 'AJUSTE' ? 'Nuevo Stock Físico Total' : 'Cantidad'"
            required
          >
            <UInput
              v-model.number="formularioMovimiento.cantidad"
              type="number"
              :min="formularioMovimiento.tipo_movimiento === 'AJUSTE' ? 0 : 1"
            />
          </UFormGroup>

          <UFormGroup
            label="Departamento o Responsable"
            :required="formularioMovimiento.tipo_movimiento === 'PRESTAMO'"
          >
            <UInput
              v-model="formularioMovimiento.departamento_o_responsable"
              placeholder="Ej: Carlos Pérez - Administración"
            />
          </UFormGroup>

          <UFormGroup label="Observación">
            <UInput
              v-model="formularioMovimiento.observacion"
              placeholder="Motivo o detalle del movimiento..."
            />
          </UFormGroup>

          <div class="flex justify-end gap-2">
            <UButton color="gray" variant="ghost" label="Cancelar" @click="modalMovimiento = false" />
            <UButton
              type="submit"
              :color="etiquetasMovimiento[formularioMovimiento.tipo_movimiento].color"
              :label="etiquetasMovimiento[formularioMovimiento.tipo_movimiento].boton"
              :loading="guardando"
            />
          </div>
        </form>
      </UCard>
    </UModal>

    <!-- Modal: Historial de Movimientos -->
    <UModal v-model="modalHistorial" :ui="{ width: 'sm:max-w-2xl' }">
      <UCard v-if="consumibleSeleccionado">
        <template #header>
          <h3 class="font-bold text-zinc-950 dark:text-white">
            Historial de Movimientos — {{ consumibleSeleccionado.sku }} ({{ consumibleSeleccionado.nombre }})
          </h3>
        </template>

        <div class="max-h-96 overflow-y-auto divide-y divide-zinc-200 dark:divide-zinc-800 text-xs">
          <p v-if="!historialMovimientos.length" class="py-6 text-center text-zinc-500">
            No hay movimientos registrados todavía.
          </p>
          <div
            v-for="mov in historialMovimientos"
            :key="mov.id"
            class="py-3 flex items-start justify-between gap-4"
          >
            <div>
              <div class="flex items-center gap-2">
                <UBadge
                  :color="
                    mov.tipo_movimiento === 'ENTRADA' || mov.tipo_movimiento === 'DEVOLUCION'
                      ? 'emerald'
                      : mov.tipo_movimiento === 'PRESTAMO'
                        ? 'primary'
                        : mov.tipo_movimiento === 'SALIDA'
                          ? 'amber'
                          : 'gray'
                  "
                  variant="subtle"
                  size="xs"
                >
                  {{ mov.tipo_movimiento }}
                </UBadge>
                <span class="font-bold text-zinc-950 dark:text-white">Cant: {{ mov.cantidad }}</span>
                <span v-if="mov.departamento_o_responsable" class="text-zinc-600 dark:text-zinc-300">
                  · {{ mov.departamento_o_responsable }}
                </span>
              </div>
              <p v-if="mov.observacion" class="text-zinc-500 dark:text-zinc-400 mt-1">
                {{ mov.observacion }}
              </p>
            </div>
            <span class="text-zinc-400 shrink-0">
              {{ new Date(mov.fecha).toLocaleString() }}
            </span>
          </div>
        </div>
      </UCard>
    </UModal>
  </div>
</template>

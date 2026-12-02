import { z } from 'zod';

const categoriasConsumible = ['CABLEADO', 'ENERGIA', 'VIDEO', 'INSUMOS'];
const medidasConsumible = ['PEQUEÑO (<= 2m)', 'MEDIANO (<= 5m)', 'GRANDE (> 5m)', 'N/A'];
const tiposMovimiento = ['ENTRADA', 'SALIDA', 'PRESTAMO', 'DEVOLUCION', 'AJUSTE'];

export const esquemaCrearConsumible = z.object({
  cuerpo: z.object({
    sku: z
      .string({ required_error: 'El SKU es obligatorio.' })
      .trim()
      .min(2, 'El SKU debe tener al menos 2 caracteres.')
      .max(50, 'El SKU no puede exceder 50 caracteres.')
      .transform((val) => val.toUpperCase()),
    nombre: z
      .string({ required_error: 'El nombre o descripción es obligatorio.' })
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(150),
    categoria: z.enum(categoriasConsumible, {
      errorMap: () => ({ message: 'Categoría no válida.' })
    }),
    clasificacion_medida: z.enum(medidasConsumible).optional().default('N/A'),
    stock_disponible: z.coerce
      .number()
      .int('El stock inicial debe ser un número entero.')
      .min(0, 'El stock inicial no puede ser negativo.')
      .optional()
      .default(0),
    stock_minimo: z.coerce
      .number()
      .int('El stock mínimo debe ser un número entero.')
      .min(0, 'El stock mínimo no puede ser negativo.')
      .optional()
      .default(5),
    ubicacion: z
      .string()
      .trim()
      .optional()
      .default('Laboratorio IT')
      .transform((val) => val || 'Laboratorio IT')
  })
});

export const esquemaMovimientoConsumible = z.object({
  parametros: z.object({
    id: z.coerce.number().int().positive('Identificador de consumible inválido.')
  }),
  cuerpo: z.object({
    tipo_movimiento: z.enum(tiposMovimiento, {
      errorMap: () => ({ message: 'Tipo de movimiento no válido.' })
    }),
    cantidad: z.coerce
      .number()
      .int('La cantidad debe ser un número entero.')
      .min(0, 'La cantidad no puede ser negativa.'),
    departamento_o_responsable: z.string().trim().optional().nullable(),
    observacion: z.string().trim().optional().nullable()
  })
});

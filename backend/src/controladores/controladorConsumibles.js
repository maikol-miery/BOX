import { Op } from 'sequelize';
import {
  conexionBaseDatos,
  Consumible,
  MovimientoConsumible
} from '../modelos/index.js';

export const obtenerConsumibles = async (req, res, next) => {
  try {
    const { busqueda, categoria, clasificacion_medida } = req.query;
    const filtro = {};

    if (categoria) filtro.categoria = categoria;
    if (clasificacion_medida) filtro.clasificacion_medida = clasificacion_medida;

    if (busqueda) {
      filtro[Op.or] = [
        { sku: { [Op.iLike]: `%${busqueda}%` } },
        { nombre: { [Op.iLike]: `%${busqueda}%` } },
        { ubicacion: { [Op.iLike]: `%${busqueda}%` } }
      ];
    }

    const lista = await Consumible.findAll({
      where: filtro,
      include: [
        {
          model: MovimientoConsumible,
          as: 'movimientos',
          limit: 5,
          order: [['fecha', 'DESC']]
        }
      ],
      order: [['nombre', 'ASC']]
    });

    return res.status(200).json({
      exito: true,
      datos: lista
    });
  } catch (error) {
    return next(error);
  }
};

export const obtenerSkusConsumibles = async (req, res, next) => {
  try {
    const registros = await Consumible.findAll({
      attributes: ['sku'],
      raw: true
    });
    return res.status(200).json({
      exito: true,
      datos: registros.map((r) => String(r.sku || '').toUpperCase()).filter(Boolean)
    });
  } catch (error) {
    return next(error);
  }
};

export const crearConsumible = async (req, res, next) => {
  const transaccion = await conexionBaseDatos.transaction();
  try {
    const skuNormalizado = String(req.body.sku || '').trim().toUpperCase();
    const existente = await Consumible.findOne({
      where: { sku: skuNormalizado },
      transaction: transaccion
    });

    if (existente) {
      await transaccion.rollback();
      return res.status(409).json({
        exito: false,
        mensaje: `Ya existe un consumible registrado con el SKU '${skuNormalizado}'.`
      });
    }

    const stockInicial = Number(req.body.stock_disponible || 0);
    const nuevoConsumible = await Consumible.create(
      {
        ...req.body,
        sku: skuNormalizado,
        stock_disponible: stockInicial,
        stock_prestado: 0
      },
      { transaction: transaccion }
    );

    if (stockInicial > 0) {
      await MovimientoConsumible.create(
        {
          consumible_id: nuevoConsumible.id,
          tipo_movimiento: 'ENTRADA',
          cantidad: stockInicial,
          departamento_o_responsable: nuevoConsumible.ubicacion,
          observacion: 'Stock inicial al registrar el consumible'
        },
        { transaction: transaccion }
      );
    }

    await transaccion.commit();

    return res.status(201).json({
      exito: true,
      mensaje: `Consumible '${nuevoConsumible.sku}' registrado correctamente.`,
      datos: nuevoConsumible
    });
  } catch (error) {
    await transaccion.rollback();
    return next(error);
  }
};

export const registrarMovimientoConsumible = async (req, res, next) => {
  const transaccion = await conexionBaseDatos.transaction();
  try {
    const { id } = req.params;
    const {
      tipo_movimiento,
      cantidad,
      departamento_o_responsable,
      observacion
    } = req.body;

    const consumible = await Consumible.findByPk(id, { transaction: transaccion });
    if (!consumible) {
      await transaccion.rollback();
      return res.status(404).json({
        exito: false,
        mensaje: 'El consumible seleccionado no existe.'
      });
    }

    const cantidadNum = Number(cantidad);
    if (tipo_movimiento !== 'AJUSTE' && cantidadNum <= 0) {
      await transaccion.rollback();
      return res.status(400).json({
        exito: false,
        mensaje: 'La cantidad debe ser mayor a 0.'
      });
    }

    let observacionFinal = observacion || null;

    if (tipo_movimiento === 'ENTRADA') {
      consumible.stock_disponible += cantidadNum;
    } else if (tipo_movimiento === 'SALIDA') {
      if (consumible.stock_disponible < cantidadNum) {
        await transaccion.rollback();
        return res.status(400).json({
          exito: false,
          mensaje: `Stock disponible insuficiente (${consumible.stock_disponible}) para dar salida a ${cantidadNum} unidad(es).`
        });
      }
      consumible.stock_disponible -= cantidadNum;
    } else if (tipo_movimiento === 'PRESTAMO') {
      if (!departamento_o_responsable || !departamento_o_responsable.trim()) {
        await transaccion.rollback();
        return res.status(400).json({
          exito: false,
          mensaje: 'Indica quién recibe o qué departamento solicita el préstamo.'
        });
      }
      if (consumible.stock_disponible < cantidadNum) {
        await transaccion.rollback();
        return res.status(400).json({
          exito: false,
          mensaje: `Stock disponible insuficiente (${consumible.stock_disponible}) para prestar ${cantidadNum} unidad(es).`
        });
      }
      consumible.stock_disponible -= cantidadNum;
      consumible.stock_prestado += cantidadNum;
    } else if (tipo_movimiento === 'DEVOLUCION') {
      if (consumible.stock_prestado < cantidadNum) {
        await transaccion.rollback();
        return res.status(400).json({
          exito: false,
          mensaje: `Solo hay ${consumible.stock_prestado} unidad(es) en préstamo para devolver.`
        });
      }
      consumible.stock_prestado -= cantidadNum;
      consumible.stock_disponible += cantidadNum;
    } else if (tipo_movimiento === 'AJUSTE') {
      const stockAnterior = consumible.stock_disponible;
      consumible.stock_disponible = cantidadNum;
      if (!observacionFinal) {
        observacionFinal = `Ajuste físico de stock: ${stockAnterior} → ${cantidadNum}`;
      }
    }

    await consumible.save({ transaction: transaccion });

    const movimiento = await MovimientoConsumible.create(
      {
        consumible_id: consumible.id,
        tipo_movimiento,
        cantidad: cantidadNum,
        departamento_o_responsable: departamento_o_responsable?.trim() || null,
        observacion: observacionFinal
      },
      { transaction: transaccion }
    );

    await transaccion.commit();

    return res.status(200).json({
      exito: true,
      mensaje: `Movimiento '${tipo_movimiento}' registrado para ${consumible.sku}.`,
      datos: {
        consumible,
        movimiento
      }
    });
  } catch (error) {
    await transaccion.rollback();
    return next(error);
  }
};

export const obtenerMovimientosConsumible = async (req, res, next) => {
  try {
    const { id } = req.params;
    const movimientos = await MovimientoConsumible.findAll({
      where: { consumible_id: id },
      order: [['fecha', 'DESC']]
    });

    return res.status(200).json({
      exito: true,
      datos: movimientos
    });
  } catch (error) {
    return next(error);
  }
};

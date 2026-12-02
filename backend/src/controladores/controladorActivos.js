import { Op, fn, col } from 'sequelize';
import {
  conexionBaseDatos,
  Activo,
  RegistroMantenimiento,
  JornadaMantenimiento,
  EntregaInsumo,
  Insumo,
  Prestamo,
  ResiduoElectronico,
  Usuario
} from '../modelos/index.js';
import { verificarClave } from '../utilidades/seguridad.js';

const TIPOS_ACTIVO_BASE = [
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

const PREFIJOS_CODIGO = {
  SOBREMESA: 'PC',
  LAPTOP: 'LAP',
  SERVIDOR: 'SRV',
  MONITOR: 'MON',
  IMPRESORA: 'IMP',
  PERIFERICO: 'PER',
  UPS: 'UPS',
  REGULADOR: 'REG',
  SWITCH: 'SWI',
  ROUTER: 'ROU',
  CABLE: 'CAB'
};

export const obtenerTiposActivos = async (req, res, next) => {
  try {
    const registros = await Activo.findAll({
      attributes: [[fn('DISTINCT', col('tipo_activo')), 'tipo_activo']],
      raw: true
    });

    const conjunto = new Set(TIPOS_ACTIVO_BASE);
    for (const fila of registros) {
      const tipo = String(fila.tipo_activo || '').trim().toUpperCase();
      if (tipo) {
        conjunto.add(tipo);
      }
    }

    return res.status(200).json({
      exito: true,
      datos: [...conjunto]
    });
  } catch (error) {
    return next(error);
  }
};

export const sugerirCodigoPorTipo = async (req, res, next) => {
  try {
    const tipo = String(req.query.tipo || '').trim().toUpperCase();
    if (!tipo) {
      return res.status(400).json({
        exito: false,
        mensaje: 'Debes indicar un tipo de activo para sugerir el código.'
      });
    }

    const limpio = tipo.replace(/[^A-Z0-9]/g, '');
    const prefijo = PREFIJOS_CODIGO[tipo] || limpio.slice(0, 3) || 'ACT';

    const existentes = await Activo.findAll({
      attributes: ['codigo'],
      where: {
        codigo: { [Op.iLike]: `${prefijo}-%` }
      },
      raw: true
    });

    let maximo = 0;
    const regexNumero = new RegExp(`^${prefijo}-(\\d+)$`, 'i');
    for (const item of existentes) {
      const coincidencia = String(item.codigo || '').match(regexNumero);
      if (coincidencia) {
        const numero = Number(coincidencia[1]);
        if (numero > maximo) maximo = numero;
      }
    }

    const correlativo = String(maximo + 1).padStart(3, '0');
    return res.status(200).json({
      exito: true,
      datos: {
        codigo_sugerido: `${prefijo}-${correlativo}`
      }
    });
  } catch (error) {
    return next(error);
  }
};

export const obtenerActivos = async (req, res, next) => {
  try {
    const { busqueda, tipo_activo, departamento, estado, es_rotativo } = req.query;
    const filtro = {};

    if (tipo_activo) filtro.tipo_activo = tipo_activo;
    if (departamento) filtro.departamento = departamento;
    if (estado) filtro.estado = estado;
    if (es_rotativo !== undefined) filtro.es_rotativo = es_rotativo === 'true';

    if (busqueda) {
      filtro[Op.or] = [
        { codigo: { [Op.iLike]: `%${busqueda}%` } },
        { marca: { [Op.iLike]: `%${busqueda}%` } },
        { modelo: { [Op.iLike]: `%${busqueda}%` } },
        { usuario_custodio: { [Op.iLike]: `%${busqueda}%` } },
        { departamento: { [Op.iLike]: `%${busqueda}%` } }
      ];
    }

    const listaActivos = await Activo.findAll({
      where: filtro,
      order: [['codigo', 'ASC']]
    });

    return res.status(200).json({
      exito: true,
      total: listaActivos.length,
      datos: listaActivos
    });
  } catch (error) {
    return next(error);
  }
};

export const obtenerHojaVidaPorCodigo = async (req, res, next) => {
  try {
    const codigoNormalizado = req.params.codigo.trim().toUpperCase();

    const activoEncontrado = await Activo.findOne({
      where: { codigo: codigoNormalizado },
      include: [
        {
          model: RegistroMantenimiento,
          as: 'historial_mantenimientos',
          include: [{ model: JornadaMantenimiento, as: 'jornada' }]
        },
        {
          model: EntregaInsumo,
          as: 'consumos_toner',
          include: [{ model: Insumo, as: 'insumo' }]
        },
        {
          model: Prestamo,
          as: 'historial_prestamos'
        },
        {
          model: ResiduoElectronico,
          as: 'registros_raee'
        }
      ],
      order: [
        [{ model: RegistroMantenimiento, as: 'historial_mantenimientos' }, 'fecha_ejecucion', 'DESC'],
        [{ model: Prestamo, as: 'historial_prestamos' }, 'fecha_salida', 'DESC']
      ]
    });

    if (!activoEncontrado) {
      return res.status(404).json({
        exito: false,
        mensaje: `No se encontró ningún activo registrado con el código QR '${codigoNormalizado}'.`
      });
    }

    return res.status(200).json({
      exito: true,
      datos: activoEncontrado
    });
  } catch (error) {
    return next(error);
  }
};

export const crearActivo = async (req, res, next) => {
  try {
    const codigoNormalizado = String(req.body.codigo || '').trim().toUpperCase();
    const duplicado = await Activo.findOne({ where: { codigo: codigoNormalizado } });
    if (duplicado) {
      return res.status(409).json({
        exito: false,
        mensaje: `Ya existe un activo registrado con el código QR '${codigoNormalizado}'.`
      });
    }

    const nuevoActivo = await Activo.create({
      ...req.body,
      codigo: codigoNormalizado
    });
    return res.status(201).json({
      exito: true,
      mensaje: `Activo '${nuevoActivo.codigo}' registrado exitosamente en el parque informático.`,
      datos: nuevoActivo
    });
  } catch (error) {
    return next(error);
  }
};

export const actualizarActivo = async (req, res, next) => {
  try {
    const { id } = req.params;
    const activoExistente = await Activo.findByPk(id);

    if (!activoExistente) {
      return res.status(404).json({
        exito: false,
        mensaje: 'El activo solicitado no existe.'
      });
    }

    if (req.body.codigo) {
      const codigoNormalizado = String(req.body.codigo).trim().toUpperCase();
      const duplicado = await Activo.findOne({
        where: {
          codigo: codigoNormalizado,
          id: { [Op.ne]: id }
        }
      });
      if (duplicado) {
        return res.status(409).json({
          exito: false,
          mensaje: `Ya existe otro activo registrado con el código QR '${codigoNormalizado}'.`
        });
      }
    }

    await activoExistente.update(req.body);

    return res.status(200).json({
      exito: true,
      mensaje: `Activo '${activoExistente.codigo}' actualizado correctamente.`,
      datos: activoExistente
    });
  } catch (error) {
    return next(error);
  }
};

export const eliminarActivo = async (req, res, next) => {
  const transaccion = await conexionBaseDatos.transaction();
  try {
    if (req.usuario?.rol !== 'ADMIN') {
      await transaccion.rollback();
      return res.status(403).json({
        exito: false,
        mensaje: 'Solo un administrador puede eliminar activos definitivamente.'
      });
    }

    const password = String(req.body?.password || '');
    if (!password) {
      await transaccion.rollback();
      return res.status(400).json({
        exito: false,
        mensaje: 'Debes ingresar tu contraseña de administrador para confirmar.'
      });
    }

    const admin = await Usuario.findByPk(req.usuario.id, { transaction: transaccion });
    if (!admin || !verificarClave(password, admin.clave_hash)) {
      await transaccion.rollback();
      return res.status(401).json({
        exito: false,
        mensaje: 'Contraseña de administrador incorrecta.'
      });
    }

    const { id } = req.params;
    const activoExistente = await Activo.findByPk(id, { transaction: transaccion });

    if (!activoExistente) {
      await transaccion.rollback();
      return res.status(404).json({
        exito: false,
        mensaje: 'El activo solicitado no existe.'
      });
    }

    await RegistroMantenimiento.destroy({ where: { activo_id: id }, transaction: transaccion });
    await EntregaInsumo.destroy({ where: { impresora_id: id }, transaction: transaccion });
    await Prestamo.destroy({ where: { activo_id: id }, transaction: transaccion });
    await ResiduoElectronico.destroy({ where: { activo_id: id }, transaction: transaccion });

    const codigoEliminado = activoExistente.codigo;
    await activoExistente.destroy({ transaction: transaccion });
    await transaccion.commit();

    return res.status(200).json({
      exito: true,
      mensaje: `Activo '${codigoEliminado}' eliminado definitivamente del sistema.`
    });
  } catch (error) {
    await transaccion.rollback();
    return next(error);
  }
};

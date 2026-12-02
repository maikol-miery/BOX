import { DataTypes } from 'sequelize';
import { conexionBaseDatos } from '../config/baseDatos.js';

export const MovimientoConsumible = conexionBaseDatos.define(
  'movimientos_consumibles',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    consumible_id: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    tipo_movimiento: {
      type: DataTypes.ENUM('ENTRADA', 'SALIDA', 'PRESTAMO', 'DEVOLUCION', 'AJUSTE'),
      allowNull: false
    },
    cantidad: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    departamento_o_responsable: {
      type: DataTypes.STRING(150),
      allowNull: true
    },
    observacion: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    fecha: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    }
  },
  {
    tableName: 'movimientos_consumibles',
    underscored: true
  }
);

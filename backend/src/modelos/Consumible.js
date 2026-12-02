import { DataTypes } from 'sequelize';
import { conexionBaseDatos } from '../config/baseDatos.js';

export const Consumible = conexionBaseDatos.define(
  'consumibles',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true
    },
    sku: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: true
    },
    nombre: {
      type: DataTypes.STRING(150),
      allowNull: false
    },
    categoria: {
      type: DataTypes.ENUM('CABLEADO', 'ENERGIA', 'VIDEO', 'INSUMOS'),
      allowNull: false
    },
    clasificacion_medida: {
      type: DataTypes.ENUM(
        'PEQUEÑO (<= 2m)',
        'MEDIANO (<= 5m)',
        'GRANDE (> 5m)',
        'N/A'
      ),
      allowNull: false,
      defaultValue: 'N/A'
    },
    stock_disponible: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    stock_prestado: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    stock_minimo: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 5
    },
    ubicacion: {
      type: DataTypes.STRING(120),
      allowNull: false,
      defaultValue: 'Laboratorio IT'
    }
  },
  {
    tableName: 'consumibles',
    underscored: true
  }
);

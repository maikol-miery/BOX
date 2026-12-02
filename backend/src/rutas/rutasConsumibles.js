import { Router } from 'express';
import {
  obtenerConsumibles,
  obtenerSkusConsumibles,
  crearConsumible,
  registrarMovimientoConsumible,
  obtenerMovimientosConsumible
} from '../controladores/controladorConsumibles.js';
import { validarEsquema } from '../middlewares/validarEsquema.js';
import {
  esquemaCrearConsumible,
  esquemaMovimientoConsumible
} from '../esquemas/esquemaConsumible.js';

const enrutadorConsumibles = Router();

enrutadorConsumibles.get('/', obtenerConsumibles);
enrutadorConsumibles.get('/skus', obtenerSkusConsumibles);
enrutadorConsumibles.post('/', validarEsquema(esquemaCrearConsumible), crearConsumible);
enrutadorConsumibles.get('/:id/movimientos', obtenerMovimientosConsumible);
enrutadorConsumibles.post(
  '/:id/movimientos',
  validarEsquema(esquemaMovimientoConsumible),
  registrarMovimientoConsumible
);

export default enrutadorConsumibles;

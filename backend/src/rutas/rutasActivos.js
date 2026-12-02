import { Router } from 'express';
import {
  obtenerActivos,
  obtenerTiposActivos,
  sugerirCodigoPorTipo,
  obtenerHojaVidaPorCodigo,
  crearActivo,
  actualizarActivo,
  eliminarActivo
} from '../controladores/controladorActivos.js';
import { validarEsquema } from '../middlewares/validarEsquema.js';
import {
  esquemaCrearActivo,
  esquemaActualizarActivo,
  esquemaParametroCodigoActivo
} from '../esquemas/esquemaActivo.js';
import { requerirAdmin } from '../middlewares/autenticacion.js';

const enrutadorActivos = Router();

enrutadorActivos.get('/', obtenerActivos);
enrutadorActivos.get('/tipos', obtenerTiposActivos);
enrutadorActivos.get('/sugerir-codigo', sugerirCodigoPorTipo);
enrutadorActivos.get(
  '/codigo/:codigo',
  validarEsquema(esquemaParametroCodigoActivo),
  obtenerHojaVidaPorCodigo
);
enrutadorActivos.post('/', validarEsquema(esquemaCrearActivo), crearActivo);
enrutadorActivos.put('/:id', validarEsquema(esquemaActualizarActivo), actualizarActivo);
enrutadorActivos.delete('/:id', requerirAdmin, eliminarActivo);

export default enrutadorActivos;

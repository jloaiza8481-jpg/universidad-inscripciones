import type { EstadoSistema } from '../models/types.ts';
import { ESTADO_INICIAL } from './seed.ts';

const STORAGE_KEY = 'universidad_inscripciones_estado_v1';

function clonarEstadoInicial(): EstadoSistema {
  return structuredClone(ESTADO_INICIAL);
}

export function cargarEstado(): EstadoSistema {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const inicial = clonarEstadoInicial();
      guardarEstado(inicial);
      return inicial;
    }

    const parsed = JSON.parse(raw) as Partial<EstadoSistema>;
    if (!Array.isArray(parsed.materias) || !Array.isArray(parsed.estudiantes)) {
      const inicial = clonarEstadoInicial();
      guardarEstado(inicial);
      return inicial;
    }

    return {
      rolActual: parsed.rolActual === 'coordinacion' ? 'coordinacion' : 'estudiante',
      estudianteActivoId:
        typeof parsed.estudianteActivoId === 'string' && parsed.estudianteActivoId.length > 0
          ? parsed.estudianteActivoId
          : ESTADO_INICIAL.estudianteActivoId,
      materias: parsed.materias,
      estudiantes: parsed.estudiantes,
      creditosMinimos:
        typeof parsed.creditosMinimos === 'number' ? parsed.creditosMinimos : ESTADO_INICIAL.creditosMinimos,
      creditosMaximos:
        typeof parsed.creditosMaximos === 'number' ? parsed.creditosMaximos : ESTADO_INICIAL.creditosMaximos,
    };
  } catch {
    const inicial = clonarEstadoInicial();
    guardarEstado(inicial);
    return inicial;
  }
}

export function guardarEstado(estado: EstadoSistema): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(estado));
}

export function reiniciarEstado(): EstadoSistema {
  const inicial = clonarEstadoInicial();
  guardarEstado(inicial);
  return inicial;
}
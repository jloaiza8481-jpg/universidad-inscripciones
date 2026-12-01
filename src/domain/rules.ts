import type {
  BloqueHorario,
  Estudiante,
  EstadoSistema,
  Materia,
  ResultadoValidacion,
} from '../models/types.ts';

export function hayChoqueBloques(a: BloqueHorario, b: BloqueHorario): boolean {
  if (a.dia !== b.dia) return false;
  return a.inicioMinutos < b.finMinutos && b.inicioMinutos < a.finMinutos;
}

export function detectarChoquesHorario(
  materiaCandidata: Materia,
  materiasInscritas: Materia[],
): string[] {
  const conflictos: string[] = [];

  for (const inscrita of materiasInscritas) {
    if (inscrita.id === materiaCandidata.id) continue;

    for (const bloqueCandidato of materiaCandidata.horarios) {
      for (const bloqueInscrito of inscrita.horarios) {
        if (hayChoqueBloques(bloqueCandidato, bloqueInscrito)) {
          conflictos.push(
            `Choque de horario el ${bloqueCandidato.dia} con ${inscrita.codigo} (${inscrita.nombre})`,
          );
          break;
        }
      }
    }
  }

  return conflictos;
}

export function verificarPrerrequisitos(
  materia: Materia,
  estudiante: Estudiante,
  todasLasMaterias: Materia[],
): string[] {
  const aprobadasIds = new Set(
    estudiante.materiasCursadas.filter((m) => m.aprobada).map((m) => m.materiaId),
  );

  const faltantes: string[] = [];

  for (const prereqId of materia.prerrequisitos) {
    if (!aprobadasIds.has(prereqId)) {
      const matPrereq = todasLasMaterias.find((m) => m.id === prereqId);
      faltantes.push(
        matPrereq ? `${matPrereq.codigo} (${matPrereq.nombre})` : prereqId,
      );
    }
  }

  return faltantes;
}

export function calcularCreditosInscritos(
  estudiante: Estudiante,
  materias: Materia[],
): number {
  const mapaMaterias = new Map(materias.map((m) => [m.id, m]));
  return estudiante.materiasInscritasIds.reduce((total, id) => {
    const mat = mapaMaterias.get(id);
    return total + (mat ? mat.creditos : 0);
  }, 0);
}

export function validarCargaCrediticia(
  creditosResultantes: number,
  minCreditos: number,
  maxCreditos: number,
): ResultadoValidacion {
  const motivos: string[] = [];

  if (creditosResultantes < minCreditos) {
    motivos.push(
      `La carga resultante (${creditosResultantes} créditos) es menor al mínimo permitido (${minCreditos} créditos).`,
    );
  }

  if (creditosResultantes > maxCreditos) {
    motivos.push(
      `La carga resultante (${creditosResultantes} créditos) excede el máximo permitido (${maxCreditos} créditos).`,
    );
  }

  return { ok: motivos.length === 0, motivos };
}

export function calcularGPA(
  estudiante: Estudiante,
  materias: Materia[],
): number {
  const mapaMaterias = new Map(materias.map((m) => [m.id, m]));
  let puntosPonderados = 0;
  let totalCreditos = 0;

  for (const cursada of estudiante.materiasCursadas) {
    const mat = mapaMaterias.get(cursada.materiaId);
    if (!mat || mat.creditos <= 0) continue;

    puntosPonderados += cursada.calificacion * mat.creditos;
    totalCreditos += mat.creditos;
  }

  if (totalCreditos === 0) return 0;
  return Number((puntosPonderados / totalCreditos).toFixed(2));
}

export function validarInscripcionMateria(
  estado: EstadoSistema,
  estudiante: Estudiante,
  materiaId: string,
): ResultadoValidacion {
  const motivos: string[] = [];
  const materia = estado.materias.find((m) => m.id === materiaId);

  if (!materia) {
    return { ok: false, motivos: ['La materia seleccionada no existe.'] };
  }

  if (estudiante.materiasInscritasIds.includes(materia.id)) {
    motivos.push(`Ya tienes inscrita ${materia.codigo} (${materia.nombre}).`);
  }

  const yaAprobada = estudiante.materiasCursadas.some(
    (c) => c.materiaId === materia.id && c.aprobada,
  );
  if (yaAprobada) {
    motivos.push(`Ya aprobaste ${materia.codigo} (${materia.nombre}).`);
  }

  if (materia.inscritosCount >= materia.cupoMaximo) {
    motivos.push(
      `No hay cupos disponibles en ${materia.codigo} (${materia.inscritosCount}/${materia.cupoMaximo}).`,
    );
  }

  const prereqsFaltantes = verificarPrerrequisitos(
    materia,
    estudiante,
    estado.materias,
  );
  if (prereqsFaltantes.length > 0) {
    motivos.push(
      `Faltan prerrequisitos aprobados: ${prereqsFaltantes.join(', ')}.`,
    );
  }

  const materiasInscritas = estado.materias.filter((m) =>
    estudiante.materiasInscritasIds.includes(m.id),
  );
  const choques = detectarChoquesHorario(materia, materiasInscritas);
  motivos.push(...choques);

  const creditosActuales = calcularCreditosInscritos(estudiante, estado.materias);
  const creditosConNueva = creditosActuales + materia.creditos;

  if (creditosConNueva > estado.creditosMaximos) {
    motivos.push(
      `Inscribir ${materia.codigo} llevaría tu carga a ${creditosConNueva} créditos (máximo ${estado.creditosMaximos}).`,
    );
  }

  return { ok: motivos.length === 0, motivos };
}

export function inscribirMateriaEnEstado(
  estado: EstadoSistema,
  estudianteId: string,
  materiaId: string,
): { estado: EstadoSistema; resultado: ResultadoValidacion } {
  const estudiante = estado.estudiantes.find((e) => e.id === estudianteId);
  if (!estudiante) {
    return {
      estado,
      resultado: { ok: false, motivos: ['Estudiante no encontrado.'] },
    };
  }

  const resultado = validarInscripcionMateria(estado, estudiante, materiaId);
  if (!resultado.ok) {
    return { estado, resultado };
  }

  const nuevoEstado: EstadoSistema = {
    ...estado,
    estudiantes: estado.estudiantes.map((est) =>
      est.id === estudianteId
        ? { ...est, materiasInscritasIds: [...est.materiasInscritasIds, materiaId] }
        : est,
    ),
    materias: estado.materias.map((mat) =>
      mat.id === materiaId
        ? { ...mat, inscritosCount: mat.inscritosCount + 1 }
        : mat,
    ),
  };

  return { estado: nuevoEstado, resultado };
}

export function retirarMateriaEnEstado(
  estado: EstadoSistema,
  estudianteId: string,
  materiaId: string,
): { estado: EstadoSistema; resultado: ResultadoValidacion } {
  const estudiante = estado.estudiantes.find((e) => e.id === estudianteId);
  if (!estudiante) {
    return {
      estado,
      resultado: { ok: false, motivos: ['Estudiante no encontrado.'] },
    };
  }

  if (!estudiante.materiasInscritasIds.includes(materiaId)) {
    return {
      estado,
      resultado: { ok: false, motivos: ['La materia no está inscrita.'] },
    };
  }

  const nuevoEstado: EstadoSistema = {
    ...estado,
    estudiantes: estado.estudiantes.map((est) =>
      est.id === estudianteId
        ? {
            ...est,
            materiasInscritasIds: est.materiasInscritasIds.filter(
              (id) => id !== materiaId,
            ),
          }
        : est,
    ),
    materias: estado.materias.map((mat) =>
      mat.id === materiaId
        ? { ...mat, inscritosCount: Math.max(0, mat.inscritosCount - 1) }
        : mat,
    ),
  };

  return {
    estado: nuevoEstado,
    resultado: { ok: true, motivos: [] },
  };
} export interface EstadoConfirmacionEstudiante {
  estudianteId: string;
  confirmada: boolean;
}

export function puedeConfirmarInscripcion(
  creditosInscritos: number,
  minCreditos: number,
  maxCreditos: number,
  yaConfirmada: boolean,
): ResultadoValidacion {
  const motivos: string[] = [];

  if (yaConfirmada) {
    motivos.push('La inscripción ya fue confirmada. Requiere coordinación para modificarla.');
  }

  const carga = validarCargaCrediticia(creditosInscritos, minCreditos, maxCreditos);
  if (!carga.ok) {
    motivos.push(...carga.motivos);
  }

  return { ok: motivos.length === 0, motivos };
}

export function puedeModificarInscripcion(
  confirmada: boolean,
  esCoordinacion: boolean,
): ResultadoValidacion {
  if (confirmada && !esCoordinacion) {
    return {
      ok: false,
      motivos: [
        'Inscripción confirmada y bloqueada. Solo coordinación puede habilitar cambios.',
      ],
    };
  }

  return { ok: true, motivos: [] };
} export type CriterioRepeticion = 'ultima' | 'mayorNota';

export function esNotaAprobatoria20(nota: number): boolean {
  if (Number.isNaN(nota) || nota < 0 || nota > 20) {
    return false;
  }
  return nota >= 10;
}

export function resolverHistorialParaIndice(
  estudiante: Estudiante,
  criterio: CriterioRepeticion = 'ultima',
): Estudiante['materiasCursadas'] {
  const porMateria = new Map<string, Estudiante['materiasCursadas'][number]>();

  for (const registro of estudiante.materiasCursadas) {
    const actual = porMateria.get(registro.materiaId);
    if (!actual) {
      porMateria.set(registro.materiaId, registro);
      continue;
    }

    if (criterio === 'mayorNota') {
      if (registro.calificacion > actual.calificacion) {
        porMateria.set(registro.materiaId, registro);
      }
    } else {
      porMateria.set(registro.materiaId, registro);
    }
  }

  return Array.from(porMateria.values());
} export interface CeldaHorarioSemanal {
  dia: BloqueHorario['dia'];
  inicioMinutos: number;
  finMinutos: number;
  codigosMaterias: string[];
}

export function construirFilasHorarioSemanal(
  materiasInscritas: Materia[],
  franjas: { inicio: number; fin: number }[] = [
    { inicio: 480, fin: 540 },
    { inicio: 540, fin: 600 },
    { inicio: 600, fin: 660 },
    { inicio: 660, fin: 720 },
  ],
): CeldaHorarioSemanal[][] {
  const dias: BloqueHorario['dia'][] = [
    'Lunes',
    'Martes',
    'Miercoles',
    'Jueves',
    'Viernes',
  ];

  return franjas.map((franja) =>
    dias.map((dia) => {
      const codigosMaterias = materiasInscritas
        .filter((mat) =>
          mat.horarios.some(
            (b) =>
              b.dia === dia &&
              b.inicioMinutos < franja.fin &&
              franja.inicio < b.finMinutos,
          ),
        )
        .map((m) => m.codigo);

      return {
        dia,
        inicioMinutos: franja.inicio,
        finMinutos: franja.fin,
        codigosMaterias,
      };
    }),
  );
} export interface ResumenSeccion {
  codigo: string;
  nombre: string;
  semestrePlan: number;
  profesor: string;
  ocupacionTexto: string;
  tieneCupo: boolean;
}

export function construirResumenSeccion(
  materia: Materia,
  semestrePlan = 1,
  profesor = 'Por asignar',
): ResumenSeccion {
  const tieneCupo = materia.inscritosCount < materia.cupoMaximo;
  return {
    codigo: materia.codigo,
    nombre: materia.nombre,
    semestrePlan,
    profesor,
    ocupacionTexto: materia.inscritosCount + '/' + materia.cupoMaximo,
    tieneCupo,
  };
}
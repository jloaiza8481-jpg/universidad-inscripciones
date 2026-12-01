import { describe, expect, it } from 'vitest';
import {
  calcularCreditosInscritos,
  calcularGPA,
  detectarChoquesHorario,
  inscribirMateriaEnEstado,
  retirarMateriaEnEstado,
  validarCargaCrediticia,
  validarInscripcionMateria,
  verificarPrerrequisitos,
} from '../domain/rules.ts';
import type { Estudiante, EstadoSistema, Materia } from '../models/types.ts';
import { ESTADO_INICIAL } from '../storage/seed.ts';

function clonarEstado(): EstadoSistema {
  return structuredClone(ESTADO_INICIAL);
}

describe('Reglas del sistema de inscripciones', () => {
  it('1. detecta choque de horario cuando dos materias coinciden en dia y rango', () => {
    const estado = clonarEstado();
    const mat101 = estado.materias.find((m) => m.id === 'mat-101')!; // Lun/Mie 08:00-09:30
    const mat201 = estado.materias.find((m) => m.id === 'mat-201')!; // Lun/Mie 09:00-10:30

    const choques = detectarChoquesHorario(mat201, [mat101]);
    expect(choques.length).toBeGreaterThan(0);
  });

  it('2. no reporta choque cuando los bloques son en distintos dias o no se solapan', () => {
    const estado = clonarEstado();
    const prg101 = estado.materias.find((m) => m.id === 'prg-101')!; // Mar/Jue 08:00-09:30
    const prg201 = estado.materias.find((m) => m.id === 'prg-201')!; // Mar/Jue 10:00-11:30

    const choques = detectarChoquesHorario(prg201, [prg101]);
    expect(choques).toEqual([]);
  });

  it('3. permite prerrequisitos cuando todas las materias requeridas estan aprobadas', () => {
    const estado = clonarEstado();
    const ana = estado.estudiantes.find((e) => e.id === 'est-1')!; // Tiene mat-101 y prg-101 aprobadas
    const prg201 = estado.materias.find((m) => m.id === 'prg-201')!; // Requiere prg-101

    const faltantes = verificarPrerrequisitos(prg201, ana, estado.materias);
    expect(faltantes).toEqual([]);
  });

  it('4. bloquea prerrequisitos cuando falta aprobar una materia requerida', () => {
    const estado = clonarEstado();
    const carlos = estado.estudiantes.find((e) => e.id === 'est-2')!; // Solo aprobo mat-101
    const prg201 = estado.materias.find((m) => m.id === 'prg-201')!; // Requiere prg-101

    const faltantes = verificarPrerrequisitos(prg201, carlos, estado.materias);
    expect(faltantes.length).toBe(1);
    expect(faltantes[0]).toContain('PRG-101');
  });

  it('5. calcula correctamente los creditos inscritos de un estudiante', () => {
    const estado = clonarEstado();
    const ana = estado.estudiantes.find((e) => e.id === 'est-1')!; // prg-201 (4) + bd-301 (3) = 7

    const creditos = calcularCreditosInscritos(ana, estado.materias);
    expect(creditos).toBe(7);
  });

  it('6. marca como invalida una carga menor a 9 creditos', () => {
    const res = validarCargaCrediticia(7, 9, 18);
    expect(res.ok).toBe(false);
    expect(res.motivos[0]).toContain('menor al mínimo');
  });

  it('7. marca como invalida una carga mayor a 18 creditos', () => {
    const res = validarCargaCrediticia(20, 9, 18);
    expect(res.ok).toBe(false);
    expect(res.motivos[0]).toContain('excede el máximo');
  });

  it('8. acepta una carga dentro del rango permitido de 9 a 18 creditos', () => {
    expect(validarCargaCrediticia(9, 9, 18).ok).toBe(true);
    expect(validarCargaCrediticia(15, 9, 18).ok).toBe(true);
    expect(validarCargaCrediticia(18, 9, 18).ok).toBe(true);
  });

  it('9. calcula el GPA ponderado por creditos en escala 0.0 a 4.0', () => {
    const estado = clonarEstado();
    const ana = estado.estudiantes.find((e) => e.id === 'est-1')!;
    // mat-101: 3.6 * 4 = 14.4; prg-101: 3.8 * 4 = 15.2 -> suma = 29.6 / 8 = 3.7
    const gpa = calcularGPA(ana, estado.materias);
    expect(gpa).toBe(3.7);
  });

  it('10. impide inscribir una materia que exceda el maximo de 18 creditos', () => {
    const estado = clonarEstado();
    const estudiante: Estudiante = {
      ...estado.estudiantes[0],
      materiasInscritasIds: ['mat-101', 'prg-101', 'mat-201', 'prg-201'], // 16 creditos
    };
    const materiaExtra: Materia = {
      id: 'extra-1',
      codigo: 'EXT-101',
      nombre: 'Electiva',
      creditos: 3, // 16 + 3 = 19 > 18
      prerrequisitos: [],
      horarios: [],
      cupoMaximo: 30,
      inscritosCount: 1,
    };
    estado.materias.push(materiaExtra);

    const validacion = validarInscripcionMateria(estado, estudiante, 'extra-1');
    expect(validacion.ok).toBe(false);
  });

  it('11. inscribe una materia valida e incrementa su contador de inscritos', () => {
    const estado = clonarEstado();
    estado.estudiantes.push({
      id: 'est-libre',
      nombre: 'Laura Diaz',
      cedula: 'V-30111222',
      materiasCursadas: [],
      materiasInscritasIds: ['prg-201', 'bd-301'], // 7 creditos, sin choques
    });

    const mat101Antes = estado.materias.find((m) => m.id === 'mat-101')!;
    const inscritosAntes = mat101Antes.inscritosCount;

    const { estado: nuevoEstado, resultado } = inscribirMateriaEnEstado(
      estado,
      'est-libre',
      'mat-101',
    );

    expect(resultado.ok).toBe(true);
    const estDespues = nuevoEstado.estudiantes.find((e) => e.id === 'est-libre')!;
    const mat101Despues = nuevoEstado.materias.find((m) => m.id === 'mat-101')!;

    expect(estDespues.materiasInscritasIds).toContain('mat-101');
    expect(mat101Despues.inscritosCount).toBe(inscritosAntes + 1);
  });

  it('12. retira una materia inscrita y decrementa su contador de inscritos', () => {
    const estado = clonarEstado();
    const bdAntes = estado.materias.find((m) => m.id === 'bd-301')!;
    const inscritosAntes = bdAntes.inscritosCount;

    const { estado: nuevoEstado, resultado } = retirarMateriaEnEstado(
      estado,
      'est-1',
      'bd-301',
    );

    expect(resultado.ok).toBe(true);
    const est1Despues = nuevoEstado.estudiantes.find((e) => e.id === 'est-1')!;
    const bdDespues = nuevoEstado.materias.find((m) => m.id === 'bd-301')!;

    expect(est1Despues.materiasInscritasIds).not.toContain('bd-301');
    expect(bdDespues.inscritosCount).toBe(Math.max(0, inscritosAntes - 1));
  });

  // --- Pruebas agregadas para cubrir casos límite del PDF ---

  it('13. no reporta choque cuando un bloque termina a las 09:00 y otro empieza a las 09:00', () => {
    const matA: Materia = {
      id: 'borde-a',
      codigo: 'BRD-1',
      nombre: 'Bloque Hasta Las 9',
      creditos: 3,
      prerrequisitos: [],
      horarios: [{ dia: 'Lunes', inicioMinutos: 480, finMinutos: 540 }], // 08:00 - 09:00
      cupoMaximo: 20,
      inscritosCount: 0,
    };

    const matB: Materia = {
      id: 'borde-b',
      codigo: 'BRD-2',
      nombre: 'Bloque Desde Las 9',
      creditos: 3,
      prerrequisitos: [],
      horarios: [{ dia: 'Lunes', inicioMinutos: 540, finMinutos: 600 }], // 09:00 - 10:00
      cupoMaximo: 20,
      inscritosCount: 0,
    };

    expect(detectarChoquesHorario(matB, [matA])).toEqual([]);
  });

  it('14. bloquea inscribir una materia ya aprobada o ya inscrita', () => {
    const estado = clonarEstado();
    const ana = estado.estudiantes.find((e) => e.id === 'est-1')!;

    const validacionAprobada = validarInscripcionMateria(estado, ana, 'mat-101');
    expect(validacionAprobada.ok).toBe(false);
    expect(validacionAprobada.motivos.some((m) => m.includes('aprobaste'))).toBe(true);

    const validacionInscrita = validarInscripcionMateria(estado, ana, 'prg-201');
    expect(validacionInscrita.ok).toBe(false);
    expect(validacionInscrita.motivos.some((m) => m.includes('inscrita'))).toBe(true);
  });

  it('15. bloquea inscribir en una seccion sin cupo disponible', () => {
    const estado = clonarEstado();
    const llena: Materia = {
      id: 'llena-1',
      codigo: 'CUP-101',
      nombre: 'Materia Llena',
      creditos: 3,
      prerrequisitos: [],
      horarios: [],
      cupoMaximo: 15,
      inscritosCount: 15,
    };
    estado.materias.push(llena);

    const estudianteLibre: Estudiante = {
      id: 'est-cupo',
      nombre: 'Pedro Ruiz',
      cedula: 'V-31222333',
      materiasCursadas: [],
      materiasInscritasIds: [],
    };

    const { estado: estadoDespues, resultado } = inscribirMateriaEnEstado(
      estado,
      estudianteLibre.id,
      'llena-1',
    );

    expect(resultado.ok).toBe(false);
    expect(estadoDespues.materias.find((m) => m.id === 'llena-1')!.inscritosCount).toBe(15);
  });
});
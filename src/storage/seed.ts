import type { EstadoSistema } from '../models/types.ts';

export const ESTADO_INICIAL: EstadoSistema = {
  rolActual: 'estudiante',
  estudianteActivoId: 'est-1',
  creditosMinimos: 9,
  creditosMaximos: 18,
  materias: [
    {
      id: 'mat-101',
      codigo: 'MAT-101',
      nombre: 'Calculo I',
      creditos: 4,
      prerrequisitos: [],
      horarios: [
        { dia: 'Lunes', inicioMinutos: 480, finMinutos: 570 }, // 08:00 - 09:30
        { dia: 'Miercoles', inicioMinutos: 480, finMinutos: 570 },
      ],
      cupoMaximo: 30,
      inscritosCount: 18,
    },
    {
      id: 'prg-101',
      codigo: 'PRG-101',
      nombre: 'Programacion I',
      creditos: 4,
      prerrequisitos: [],
      horarios: [
        { dia: 'Martes', inicioMinutos: 480, finMinutos: 570 }, // 08:00 - 09:30
        { dia: 'Jueves', inicioMinutos: 480, finMinutos: 570 },
      ],
      cupoMaximo: 25,
      inscritosCount: 20,
    },
    {
      id: 'mat-201',
      codigo: 'MAT-201',
      nombre: 'Calculo II',
      creditos: 4,
      prerrequisitos: ['mat-101'],
      horarios: [
        { dia: 'Lunes', inicioMinutos: 540, finMinutos: 630 }, // 09:00 - 10:30 (choca con MAT-101 si ambos están)
        { dia: 'Miercoles', inicioMinutos: 540, finMinutos: 630 },
      ],
      cupoMaximo: 30,
      inscritosCount: 12,
    },
    {
      id: 'prg-201',
      codigo: 'PRG-201',
      nombre: 'Estructuras de Datos',
      creditos: 4,
      prerrequisitos: ['prg-101'],
      horarios: [
        { dia: 'Martes', inicioMinutos: 600, finMinutos: 690 }, // 10:00 - 11:30
        { dia: 'Jueves', inicioMinutos: 600, finMinutos: 690 },
      ],
      cupoMaximo: 25,
      inscritosCount: 15,
    },
    {
      id: 'bd-301',
      codigo: 'BD-301',
      nombre: 'Bases de Datos',
      creditos: 3,
      prerrequisitos: ['prg-201'],
      horarios: [
        { dia: 'Viernes', inicioMinutos: 480, finMinutos: 600 }, // 08:00 - 10:00
      ],
      cupoMaximo: 20,
      inscritosCount: 10,
    },
    {
      id: 'arq-202',
      codigo: 'ARQ-202',
      nombre: 'Arquitectura del Computador',
      creditos: 3,
      prerrequisitos: ['prg-101'],
      horarios: [
        { dia: 'Viernes', inicioMinutos: 540, finMinutos: 660 }, // 09:00 - 11:00 (choca con BD-301)
      ],
      cupoMaximo: 20,
      inscritosCount: 14,
    },
  ],
  estudiantes: [
    {
      id: 'est-1',
      nombre: 'Ana Gomez',
      cedula: 'V-28456123',
      materiasCursadas: [
        { materiaId: 'mat-101', calificacion: 3.6, aprobada: true },
        { materiaId: 'prg-101', calificacion: 3.8, aprobada: true },
      ],
      materiasInscritasIds: ['prg-201', 'bd-301'], // 7 créditos actuales (falta alcanzar al menos 9 para cumplir mínimo)
    },
    {
      id: 'est-2',
      nombre: 'Carlos Perez',
      cedula: 'V-29112345',
      materiasCursadas: [
        { materiaId: 'mat-101', calificacion: 2.5, aprobada: true },
      ],
      materiasInscritasIds: ['prg-101', 'mat-201'], // 8 créditos
    },
  ],
};
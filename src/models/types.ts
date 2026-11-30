export type RolUsuario = 'estudiante' | 'coordinacion';

export type DiaSemana = 'Lunes' | 'Martes' | 'Miercoles' | 'Jueves' | 'Viernes';

export interface BloqueHorario {
  dia: DiaSemana;
  /** Minutos desde las 00:00, por ejemplo 480 = 08:00, 570 = 09:30 */
  inicioMinutos: number;
  finMinutos: number;
}

export interface Materia {
  id: string;
  codigo: string;
  nombre: string;
  creditos: number;
  prerrequisitos: string[]; // IDs de materias requeridas
  horarios: BloqueHorario[];
  cupoMaximo: number;
  inscritosCount: number;
}

export interface MateriaCursada {
  materiaId: string;
  /** Escala GPA de 0.0 a 4.0 */
  calificacion: number;
  aprobada: boolean;
}

export interface Estudiante {
  id: string;
  nombre: string;
  cedula: string;
  materiasCursadas: MateriaCursada[];
  materiasInscritasIds: string[];
}

export interface ResultadoValidacion {
  ok: boolean;
  motivos: string[];
}

export interface EstadoSistema {
  rolActual: RolUsuario;
  estudianteActivoId: string;
  materias: Materia[];
  estudiantes: Estudiante[];
  creditosMinimos: number; // 9
  creditosMaximos: number; // 18
}
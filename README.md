# Sistema de Inscripciones Universitarias (Programación II)

Aplicación web desarrollada en TypeScript (strict), HTML y CSS, con pruebas unitarias en **Vitest, para gestionar inscripciones y retiros de materias bajo reglas académicas.

## Reglas implementadas
- Carga crediticia: control de créditos inscritos y validación del rango permitido (9 a 18 créditos).
- Prerrequisitos: verificación de materias aprobadas requeridas antes de inscribir.
- Horarios: detección de choques por día y rango horario, respetando bordes exactos (por ejemplo, un bloque que termina a las 09:00 y otro que inicia a las 09:00 no chocan).
- Cupos y estados: bloqueo de inscripción en materias sin cupo disponible, ya inscritas o ya aprobadas, y actualización de inscritos al inscribir o retirar.
- GPA: cálculo ponderado por créditos en escala de 0.0 a 4.0.

## División del trabajo
- Integrante 1 (Juan Loaiza): estructura base del repositorio, modelos/tipos, persistencia/semilla y vistas iniciales.
- Integrante 2 (Santiago Benítez): ampliación de pruebas unitarias, validación de casos límite de reglas de estudiante, revisión de estilos y documentación.

## Comandos para ejecutar y probar
- Instalar dependencias: npm install
- Ejecutar en desarrollo: npm run dev
- Compilar proyecto: npm run build
- Ejecutar pruebas unitarias: npx vitest run

## Arquitectura
- src/domain/rules.ts: tipos del dominio y funciones puras para horarios, borde de 09:00, prerrequisitos, carga crediticia (9 a 18), cupos, GPA, confirmación/bloqueo de inscripción, escala de 0 a 20 (aprobación con 10), historial de materias repetidas, filas de horario semanal y resumen de sección.
- src/ui/view.ts y src/main.ts: renderizado de la interfaz y manejo de acciones del usuario.
- src/test/rules.test.ts: suite de pruebas unitarias ejecutada con Vitest.

## Modelo de datos
- Estudiante: contiene historial de materias cursadas (con calificaciones y estado de aprobación) y materias inscritas actualmente.
- Materia / Sección: incluye código, nombre, créditos, cupo máximo, contador de inscritos y bloques horarios.
- BloqueHorario: representa día de la semana, minuto de inicio y minuto de fin (en minutos desde las 00:00).

## Decisiones de ambigüedad
- Borde exacto de 09:00: si un bloque termina a las 09:00 y otro comienza a las 09:00, no se considera choque de horario.
- Rango de créditos: se valida un mínimo de 9 y un máximo de 18 créditos, impidiendo inscripciones que superen el límite máximo.
- Calificaciones y repeticiones: se aplica escala del 0 al 20 con aprobación mínima de 10, soportando criterio por última cursada o mayor calificación para el historial.
- Confirmación de inscripción: al marcar la inscripción como confirmada, se bloquean modificaciones directas hasta que se permita editar nuevamente.
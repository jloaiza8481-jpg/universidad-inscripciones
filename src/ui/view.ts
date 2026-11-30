import {
  calcularCreditosInscritos,
  calcularGPA,
  inscribirMateriaEnEstado,
  retirarMateriaEnEstado,
  validarCargaCrediticia,
  validarInscripcionMateria,
  verificarPrerrequisitos,
} from '../domain/rules.ts';
import type { BloqueHorario, Estudiante, EstadoSistema, Materia, RolUsuario } from '../models/types.ts';
import { guardarEstado, reiniciarEstado } from '../storage/storage.ts';

function formatearHora(minutos: number): string {
  const h = Math.floor(minutos / 60)
    .toString()
    .padStart(2, '0');
  const m = (minutos % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function formatearHorarios(horarios: BloqueHorario[]): string {
  if (horarios.length === 0) return 'Sin horario asignado';
  return horarios
    .map((b) => `${b.dia} ${formatearHora(b.inicioMinutos)}-${formatearHora(b.finMinutos)}`)
    .join(' | ');
}

function obtenerEstudianteActivo(estado: EstadoSistema): Estudiante {
  return (
    estado.estudiantes.find((e) => e.id === estado.estudianteActivoId) ??
    estado.estudiantes[0]
  );
}

export function montarApp(contenedor: HTMLElement, estadoInicial: EstadoSistema): void {
  let estado: EstadoSistema = estadoInicial;
  let mensajesFeedback: { tipo: 'ok' | 'error'; textos: string[] } | null = null;

  function actualizarYGuardar(nuevoEstado: EstadoSistema): void {
    estado = nuevoEstado;
    guardarEstado(estado);
    render();
  }

  function render(): void {
    const estudiante = obtenerEstudianteActivo(estado);
    const creditosInscritos = calcularCreditosInscritos(estudiante, estado.materias);
    const validacionCarga = validarCargaCrediticia(
      creditosInscritos,
      estado.creditosMinimos,
      estado.creditosMaximos,
    );
    const gpa = calcularGPA(estudiante, estado.materias);

    const materiasInscritas = estado.materias.filter((m) =>
      estudiante.materiasInscritasIds.includes(m.id),
    );

    const aprobadasIds = new Set(
      estudiante.materiasCursadas.filter((c) => c.aprobada).map((c) => c.materiaId),
    );

    contenedor.innerHTML = `
      <div class="app-shell">
        <header class="topbar">
          <div>
            <h1>Inscripciones Universitarias</h1>
            <p class="subtitle">Control de créditos (${estado.creditosMinimos}–${estado.creditosMaximos}), prerrequisitos, horarios y GPA</p>
          </div>
          <div class="topbar-actions">
            <label class="control-group">
              <span>Rol:</span>
              <select id="select-rol">
                <option value="estudiante" ${estado.rolActual === 'estudiante' ? 'selected' : ''}>Estudiante</option>
                <option value="coordinacion" ${estado.rolActual === 'coordinacion' ? 'selected' : ''}>Coordinación</option>
              </select>
            </label>
            <button id="btn-reiniciar" type="button" class="btn btn-secondary">Reiniciar datos</button>
          </div>
        </header>

        <section class="summary-grid" aria-label="Resumen académico">
          <div class="card">
            <span class="label">Estudiante activo</span>
            <select id="select-estudiante" class="select-full">
              ${estado.estudiantes
                .map(
                  (est) =>
                    `<option value="${est.id}" ${est.id === estudiante.id ? 'selected' : ''}>${est.nombre} (${est.cedula})</option>`,
                )
                .join('')}
            </select>
          </div>

          <div class="card">
            <span class="label">Créditos inscritos</span>
            <strong class="metric">${creditosInscritos} / ${estado.creditosMaximos}</strong>
            <span class="badge ${validacionCarga.ok ? 'badge-ok' : 'badge-warn'}">
              ${validacionCarga.ok ? `Dentro del rango (${estado.creditosMinimos}–${estado.creditosMaximos})` : validacionCarga.motivos[0]}
            </span>
          </div>

          <div class="card">
            <span class="label">GPA acumulado</span>
            <strong class="metric">${gpa.toFixed(2)} / 4.00</strong>
            <span class="muted">${estudiante.materiasCursadas.length} materia(s) cursada(s)</span>
          </div>
        </section>

        ${
          mensajesFeedback
            ? `
          <div class="alert ${mensajesFeedback.tipo === 'ok' ? 'alert-ok' : 'alert-error'}" role="alert">
            <ul>
              ${mensajesFeedback.textos.map((t) => `<li>${t}</li>`).join('')}
            </ul>
          </div>
        `
            : ''
        }

        ${
          estado.rolActual === 'estudiante'
            ? renderVistaEstudiante(estado, estudiante, materiasInscritas, aprobadasIds)
            : renderVistaCoordinacion(estado)
        }
      </div>
    `;

    bindEventos(estudiante);
  }

  function renderVistaEstudiante(
    estadoActual: EstadoSistema,
    estudiante: Estudiante,
    materiasInscritas: Materia[],
    aprobadasIds: Set<string>,
  ): string {
    return `
      <main class="main-grid">
        <section class="panel">
          <h2>Oferta de materias</h2>
          <div class="course-list">
            ${estadoActual.materias
              .map((materia) => {
                const estaInscrita = estudiante.materiasInscritasIds.includes(materia.id);
                const yaAprobada = aprobadasIds.has(materia.id);
                const prereqsFaltantes = verificarPrerrequisitos(
                  materia,
                  estudiante,
                  estadoActual.materias,
                );
                const validacion = validarInscripcionMateria(
                  estadoActual,
                  estudiante,
                  materia.id,
                );

                return `
                  <article class="course-card">
                    <div class="course-header">
                      <div>
                        <span class="code">${materia.codigo}</span>
                        <h3>${materia.nombre}</h3>
                      </div>
                      <span class="credits">${materia.creditos} créd.</span>
                    </div>
                    <p class="meta"><strong>Horario:</strong> ${formatearHorarios(materia.horarios)}</p>
                    <p class="meta"><strong>Cupos:</strong> ${materia.inscritosCount}/${materia.cupoMaximo}</p>
                    <p class="meta">
                      <strong>Prerrequisitos:</strong>
                      ${
                        materia.prerrequisitos.length === 0
                          ? 'Ninguno'
                          : prereqsFaltantes.length === 0
                            ? 'Cumplidos'
                            : `Faltan: ${prereqsFaltantes.join(', ')}`
                      }
                    </p>
                    <div class="course-actions">
                      ${
                        estaInscrita
                          ? `<button type="button" class="btn btn-danger" data-retirar="${materia.id}">Retirar materia</button>`
                          : yaAprobada
                            ? `<span class="tag tag-approved">Aprobada</span>`
                            : `<button type="button" class="btn btn-primary" data-inscribir="${materia.id}" ${!validacion.ok ? 'title="' + validacion.motivos.join(' | ') + '"' : ''}>Inscribir</button>`
                      }
                    </div>
                    ${
                      !estaInscrita && !yaAprobada && !validacion.ok
                        ? `<p class="hint-error">${validacion.motivos[0]}</p>`
                        : ''
                    }
                  </article>
                `;
              })
              .join('')}
          </div>
        </section>

        <section class="panel">
          <h2>Materias inscritas (${materiasInscritas.length})</h2>
          ${
            materiasInscritas.length === 0
              ? '<p class="muted">No tienes materias inscritas actualmente.</p>'
              : `
            <div class="inscritas-list">
              ${materiasInscritas
                .map(
                  (m) => `
                <div class="inscrita-item">
                  <div>
                    <strong>${m.codigo} — ${m.nombre}</strong>
                    <div class="muted">${m.creditos} créditos · ${formatearHorarios(m.horarios)}</div>
                  </div>
                  <button type="button" class="btn btn-danger btn-sm" data-retirar="${m.id}">Retirar</button>
                </div>
              `,
                )
                .join('')}
            </div>
          `
          }

          <h3 class="sub-heading">Historial académico</h3>
          <ul class="history-list">
            ${estudiante.materiasCursadas
              .map((c) => {
                const mat = estadoActual.materias.find((m) => m.id === c.materiaId);
                return `
                  <li>
                    <span>${mat ? `${mat.codigo} (${mat.nombre})` : c.materiaId}</span>
                    <strong>${c.calificacion.toFixed(2)} · ${c.aprobada ? 'Aprobada' : 'Reprobada'}</strong>
                  </li>
                `;
              })
              .join('')}
          </ul>
        </section>
      </main>
    `;
  }

  function renderVistaCoordinacion(estadoActual: EstadoSistema): string {
    return `
      <main class="panel">
        <h2>Vista de Coordinación — Cupos y Carga</h2>
        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Código</th>
                <th>Materia</th>
                <th>Créditos</th>
                <th>Horario</th>
                <th>Inscritos / Cupo</th>
              </tr>
            </thead>
            <tbody>
              ${estadoActual.materias
                .map(
                  (m) => `
                <tr>
                  <td>${m.codigo}</td>
                  <td>${m.nombre}</td>
                  <td>${m.creditos}</td>
                  <td>${formatearHorarios(m.horarios)}</td>
                  <td>${m.inscritosCount} / ${m.cupoMaximo}</td>
                </tr>
              `,
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </main>
    `;
  }

  function bindEventos(estudiante: Estudiante): void {
    const selectRol = contenedor.querySelector<HTMLSelectElement>('#select-rol');
    selectRol?.addEventListener('change', () => {
      mensajesFeedback = null;
      actualizarYGuardar({
        ...estado,
        rolActual: selectRol.value as RolUsuario,
      });
    });

    const selectEst = contenedor.querySelector<HTMLSelectElement>('#select-estudiante');
    selectEst?.addEventListener('change', () => {
      mensajesFeedback = null;
      actualizarYGuardar({
        ...estado,
        estudianteActivoId: selectEst.value,
      });
    });

    const btnReiniciar = contenedor.querySelector<HTMLButtonElement>('#btn-reiniciar');
    btnReiniciar?.addEventListener('click', () => {
      mensajesFeedback = {
        tipo: 'ok',
        textos: ['Datos reiniciados a los valores iniciales de prueba.'],
      };
      actualizarYGuardar(reiniciarEstado());
    });

    contenedor.querySelectorAll<HTMLButtonElement>('[data-inscribir]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const materiaId = btn.dataset.inscribir;
        if (!materiaId) return;

        const { estado: nuevoEstado, resultado } = inscribirMateriaEnEstado(
          estado,
          estudiante.id,
          materiaId,
        );

        if (!resultado.ok) {
          mensajesFeedback = { tipo: 'error', textos: resultado.motivos };
          render();
          return;
        }

        const mat = estado.materias.find((m) => m.id === materiaId);
        mensajesFeedback = {
          tipo: 'ok',
          textos: [`Materia inscrita: ${mat ? `${mat.codigo} (${mat.nombre})` : materiaId}.`],
        };
        actualizarYGuardar(nuevoEstado);
      });
    });

    contenedor.querySelectorAll<HTMLButtonElement>('[data-retirar]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const materiaId = btn.dataset.retirar;
        if (!materiaId) return;

        const { estado: nuevoEstado, resultado } = retirarMateriaEnEstado(
          estado,
          estudiante.id,
          materiaId,
        );

        if (!resultado.ok) {
          mensajesFeedback = { tipo: 'error', textos: resultado.motivos };
          render();
          return;
        }

        const mat = estado.materias.find((m) => m.id === materiaId);
        mensajesFeedback = {
          tipo: 'ok',
          textos: [`Materia retirada: ${mat ? `${mat.codigo} (${mat.nombre})` : materiaId}.`],
        };
        actualizarYGuardar(nuevoEstado);
      });
    });
  }

  render();
}
import './style.css';
import { cargarEstado } from './storage/storage.ts';
import { montarApp } from './ui/view.ts';

const appElement = document.querySelector<HTMLElement>('#app');

if (appElement) {
  const estado = cargarEstado();
  montarApp(appElement, estado);
}
import { useCallback, useEffect, useState } from 'react';
import type { NavItem } from '../components/dashboard/Sidebar';

// Dirección de cada sección del panel, ej. .../gestion-solicitudes/#/solicitudes.
// Va después del # para que funcione en GitHub Pages sin configurar el servidor.
const RUTAS: Record<NavItem, string> = {
  inicio: 'inicio',
  nueva: 'nueva',
  mis: 'solicitudes',
  integrantes: 'integrantes',
  perfil: 'perfil',
};

// La sección que dice la dirección, o null si no dice ninguna conocida
export const seccionDeLaDireccion = (hash: string): NavItem | null => {
  const ruta = hash.replace(/^#\/?/, '');
  return (Object.keys(RUTAS) as NavItem[]).find((s) => RUTAS[s] === ruta) ?? null;
};

export const direccionDe = (seccion: NavItem) => `#/${RUTAS[seccion]}`;

// Sección actual del panel, guardada en la dirección: sobrevive a recargar la página,
// y los botones Atrás y Adelante del navegador pasan de una sección a otra.
export function useSeccion(inicial: NavItem) {
  const [seccion, setSeccion] = useState<NavItem>(() => seccionDeLaDireccion(window.location.hash) ?? inicial);

  useEffect(() => {
    const alCambiar = () => {
      const nueva = seccionDeLaDireccion(window.location.hash);
      if (nueva) setSeccion(nueva);
    };
    window.addEventListener('hashchange', alCambiar);
    return () => window.removeEventListener('hashchange', alCambiar);
  }, []);

  const irA = useCallback((nueva: NavItem) => {
    setSeccion(nueva);
    if (window.location.hash !== direccionDe(nueva)) window.location.hash = direccionDe(nueva);
  }, []);

  return [seccion, irA] as const;
}

// Al cerrar sesión se quita la sección de la dirección, para que la próxima persona empiece de cero
export const limpiarDireccion = () =>
  window.history.replaceState(null, '', window.location.pathname + window.location.search);

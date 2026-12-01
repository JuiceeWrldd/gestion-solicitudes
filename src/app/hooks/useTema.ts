import { useState } from 'react';

export type Tema = 'claro' | 'oscuro';

const CLAVE = 'tema';

// El tema con el que arranca la página. index.html ya puso la clase "dark" antes de cargar React
// (según lo guardado o la preferencia del sistema), así que basta con leerla.
const temaActual = (): Tema => (document.documentElement.classList.contains('dark') ? 'oscuro' : 'claro');

// Modo claro u oscuro. La elección se guarda en el navegador para la próxima visita.
export function useTema() {
  const [tema, setTema] = useState<Tema>(temaActual);

  const alternarTema = () => {
    const nuevo: Tema = tema === 'oscuro' ? 'claro' : 'oscuro';
    document.documentElement.classList.toggle('dark', nuevo === 'oscuro');
    try {
      localStorage.setItem(CLAVE, nuevo);
    } catch {
      // modo privado o almacenamiento bloqueado: el cambio vale solo para esta visita
    }
    setTema(nuevo);
  };

  return { tema, alternarTema };
}

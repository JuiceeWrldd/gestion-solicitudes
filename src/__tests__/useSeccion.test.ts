import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { direccionDe, limpiarDireccion, seccionDeLaDireccion, useSeccion } from '../app/hooks/useSeccion';

// Cambia la dirección como lo haría el usuario (o el botón Atrás) y avisa a la página
const irADireccion = (hash: string) => {
  window.location.hash = hash;
  window.dispatchEvent(new HashChangeEvent('hashchange'));
};

describe('seccionDeLaDireccion', () => {
  it('reconoce cada sección, con o sin la barra', () => {
    expect(seccionDeLaDireccion('#/solicitudes')).toBe('mis');
    expect(seccionDeLaDireccion('#/inicio')).toBe('inicio');
    expect(seccionDeLaDireccion('#perfil')).toBe('perfil');
  });

  it('una dirección vacía o desconocida no es ninguna sección', () => {
    expect(seccionDeLaDireccion('')).toBeNull();
    expect(seccionDeLaDireccion('#/cualquier-cosa')).toBeNull();
  });

  it('la dirección de cada sección se vuelve a leer igual', () => {
    for (const s of ['inicio', 'nueva', 'mis', 'integrantes', 'perfil'] as const) {
      expect(seccionDeLaDireccion(direccionDe(s))).toBe(s);
    }
  });
});

describe('useSeccion', () => {
  afterEach(() => limpiarDireccion());

  it('sin dirección arranca en la sección por defecto', () => {
    expect(renderHook(() => useSeccion('nueva')).result.current[0]).toBe('nueva');
  });

  it('al recargar con una dirección, arranca en esa sección', () => {
    window.location.hash = '#/solicitudes';
    expect(renderHook(() => useSeccion('nueva')).result.current[0]).toBe('mis');
  });

  it('ir a una sección cambia la dirección', () => {
    const { result } = renderHook(() => useSeccion('nueva'));

    act(() => result.current[1]('perfil'));

    expect(result.current[0]).toBe('perfil');
    expect(window.location.hash).toBe('#/perfil');
  });

  it('si la dirección cambia (Atrás o Adelante), cambia la sección', () => {
    const { result } = renderHook(() => useSeccion('nueva'));

    act(() => irADireccion('#/inicio'));
    expect(result.current[0]).toBe('inicio');

    act(() => irADireccion('#/no-existe'));
    expect(result.current[0]).toBe('inicio');
  });

  it('limpiarDireccion quita la sección de la dirección', () => {
    window.location.hash = '#/perfil';
    limpiarDireccion();
    expect(window.location.hash).toBe('');
  });
});

import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useTema } from '../app/hooks/useTema';

const html = document.documentElement;

describe('useTema', () => {
  afterEach(() => {
    html.classList.remove('dark');
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('arranca con el tema que dejó puesto index.html', () => {
    expect(renderHook(() => useTema()).result.current.tema).toBe('claro');

    html.classList.add('dark');
    expect(renderHook(() => useTema()).result.current.tema).toBe('oscuro');
  });

  it('al alternar cambia la clase de la página y guarda la elección', () => {
    const { result } = renderHook(() => useTema());

    act(() => result.current.alternarTema());
    expect(result.current.tema).toBe('oscuro');
    expect(html).toHaveClass('dark');
    expect(localStorage.getItem('tema')).toBe('oscuro');

    act(() => result.current.alternarTema());
    expect(result.current.tema).toBe('claro');
    expect(html).not.toHaveClass('dark');
    expect(localStorage.getItem('tema')).toBe('claro');
  });

  it('si el navegador no deja guardar, igual cambia el tema', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    const { result } = renderHook(() => useTema());

    act(() => result.current.alternarTema());
    expect(result.current.tema).toBe('oscuro');
    expect(html).toHaveClass('dark');
  });
});

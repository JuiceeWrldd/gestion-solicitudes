import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { OficinasForm } from '../app/components/dashboard/OficinasForm';
import { cambiarOficinasEmpresa } from '../app/services/perfil';
import { DEPARTAMENTOS, oficinasDe } from '../app/config/departamentos';

vi.mock('../app/services/perfil', () => ({ cambiarOficinasEmpresa: vi.fn() }));

const mostrar = (oficinas = ['Logística', 'Bodega Norte'], onCambiadas = vi.fn()) => {
  render(<OficinasForm orgId="org1" oficinasActuales={oficinas} onCambiadas={onCambiadas} />);
  return onCambiadas;
};

const campo = () => screen.getByLabelText('Nueva oficina');
const guardar = () => screen.getByRole('button', { name: 'Guardar oficinas' });
const agregar = (texto: string) => {
  fireEvent.change(campo(), { target: { value: texto } });
  fireEvent.click(screen.getByRole('button', { name: 'Agregar' }));
};
const lista = () => screen.getAllByRole('listitem').map((li) => li.textContent);

describe('OficinasForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cambiarOficinasEmpresa).mockResolvedValue(undefined);
  });

  it('muestra las oficinas actuales y no deja guardar si no cambiaron', () => {
    mostrar();

    expect(lista()).toEqual(['Logística', 'Bodega Norte']);
    expect(guardar()).toBeDisabled();
  });

  it('agrega una oficina limpia y la guarda', async () => {
    const onCambiadas = mostrar();

    agregar('  <b>Sede</b>   Cali ');
    expect(lista()).toEqual(['Logística', 'Bodega Norte', 'Sede Cali']);
    expect(campo()).toHaveValue('');
    fireEvent.click(guardar());

    await waitFor(() => expect(onCambiadas).toHaveBeenCalledWith(['Logística', 'Bodega Norte', 'Sede Cali']));
    expect(cambiarOficinasEmpresa).toHaveBeenCalledWith('org1', ['Logística', 'Bodega Norte', 'Sede Cali']);
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
  });

  it('Enter en el campo agrega la oficina, sin guardar todavía', () => {
    mostrar();

    fireEvent.change(campo(), { target: { value: 'Sede Cali' } });
    fireEvent.keyDown(campo(), { key: 'Enter' });

    expect(lista()).toContain('Sede Cali');
    expect(cambiarOficinasEmpresa).not.toHaveBeenCalled();
  });

  it('no acepta una repetida (sin importar tildes ni mayúsculas) ni una muy corta', () => {
    mostrar();

    agregar('LOGISTICA');
    expect(screen.getByText('Esa oficina ya está')).toBeInTheDocument();
    agregar('B');
    expect(screen.getByText('Mínimo 2 caracteres')).toBeInTheDocument();
    expect(lista()).toHaveLength(2);
  });

  it('no deja pasar de 30 oficinas', () => {
    mostrar(Array.from({ length: 30 }, (_, i) => `Oficina ${i + 1}`));

    agregar('Una más');
    expect(screen.getByText('Máximo 30 oficinas')).toBeInTheDocument();
  });

  it('quita una oficina, pero siempre deja al menos una', () => {
    mostrar();

    fireEvent.click(screen.getByRole('button', { name: 'Quitar Bodega Norte' }));
    expect(lista()).toEqual(['Logística']);
    expect(screen.getByRole('button', { name: 'Quitar Logística' })).toBeDisabled();
    expect(guardar()).toBeEnabled();
  });

  it('si no se puede guardar, lo avisa y conserva los cambios', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(cambiarOficinasEmpresa).mockRejectedValue(new Error('sin permisos'));
    const onCambiadas = mostrar();

    agregar('Sede Cali');
    fireEvent.click(guardar());

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudieron guardar las oficinas');
    expect(onCambiadas).not.toHaveBeenCalled();
    expect(lista()).toContain('Sede Cali');
  });
});

describe('oficinasDe', () => {
  it('usa las de la empresa, o las de por defecto si no tiene', () => {
    expect(oficinasDe({ nombre: 'A', adminId: 'x', oficinas: ['Bodega'] })).toEqual(['Bodega']);
    expect(oficinasDe({ nombre: 'A', adminId: 'x' })).toBe(DEPARTAMENTOS);
    expect(oficinasDe({ nombre: 'A', adminId: 'x', oficinas: [] })).toBe(DEPARTAMENTOS);
    expect(oficinasDe(null)).toBe(DEPARTAMENTOS);
  });
});

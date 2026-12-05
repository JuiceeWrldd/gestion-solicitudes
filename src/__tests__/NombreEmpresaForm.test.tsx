import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NombreEmpresaForm } from '../app/components/dashboard/NombreEmpresaForm';
import { cambiarNombreEmpresa } from '../app/services/perfil';

vi.mock('../app/services/perfil', () => ({ cambiarNombreEmpresa: vi.fn() }));

const mostrar = (onCambiado = vi.fn()) => {
  render(<NombreEmpresaForm orgId="org1" nombreActual="Distribuidora Andina" onCambiado={onCambiado} />);
  return onCambiado;
};

const campo = () => screen.getByLabelText('Nombre de la empresa');
const boton = () => screen.getByRole('button', { name: 'Guardar nombre' });
const escribir = (texto: string) => fireEvent.change(campo(), { target: { value: texto } });

describe('NombreEmpresaForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(cambiarNombreEmpresa).mockResolvedValue(undefined);
  });

  it('muestra el nombre actual y no deja guardar si no cambió', () => {
    mostrar();

    expect(campo()).toHaveValue('Distribuidora Andina');
    expect(boton()).toBeDisabled();
    escribir('Distribuidora Andina   ');
    expect(boton()).toBeDisabled();
  });

  it('guarda el nombre limpio, avisa a la pantalla y dice que quedó listo', async () => {
    const onCambiado = mostrar();

    escribir('  Distribuidora   Andina S.A.S ');
    fireEvent.click(boton());

    await waitFor(() => expect(onCambiado).toHaveBeenCalledWith('Distribuidora Andina S.A.S'));
    expect(cambiarNombreEmpresa).toHaveBeenCalledWith('org1', 'Distribuidora Andina S.A.S');
    expect(screen.getByRole('status')).toHaveTextContent('Listo');
  });

  it('no deja un nombre de menos de 2 caracteres', () => {
    mostrar();

    escribir('A');
    fireEvent.click(boton());

    expect(screen.getByText('Mínimo 2 caracteres')).toBeInTheDocument();
    expect(cambiarNombreEmpresa).not.toHaveBeenCalled();
  });

  it('si Firestore no lo guarda, lo dice y no cambia el nombre en pantalla', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(cambiarNombreEmpresa).mockRejectedValue(new Error('permission-denied'));
    const onCambiado = mostrar();

    escribir('Otra Empresa');
    fireEvent.click(boton());

    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo cambiar el nombre');
    expect(onCambiado).not.toHaveBeenCalled();
  });
});

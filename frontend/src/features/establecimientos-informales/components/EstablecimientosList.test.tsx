import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '@shared/ui';
import type { Establecimiento } from '../model/establecimiento';
import { EstablecimientosList } from './EstablecimientosList';

const mutateInfo = vi.fn();
const mutateStatus = vi.fn();
const mutateNombre = vi.fn();
const mutateEliminar = vi.fn();

vi.mock('../api/useEstablecimientos', () => ({
  useEstablecimientos: () => ({ data: DATA, isLoading: false, isError: false }),
  useActualizarInfoCampo: () => ({ mutate: mutateInfo, isPending: false }),
  useActualizarStatusCampo: () => ({ mutate: mutateStatus, isPending: false }),
  useActualizarNombreResponsable: () => ({ mutate: mutateNombre, isPending: false }),
  useEliminarEstablecimiento: () => ({ mutate: mutateEliminar, isPending: false }),
}));

let DATA: Establecimiento[] = [];

function establecimiento(over: Partial<Establecimiento> = {}): Establecimiento {
  return {
    id: '1',
    nombre: 'Tienda Doña María',
    status: 'informal',
    lat: 20.9,
    lng: -89.6,
    direccion: 'Calle 60',
    giro: 'Abarrotes',
    notas: null,
    foto_url: null,
    registrado_por_uid: 'u1',
    registrado_por_email: 'asesor@canaco.mx',
    registrado_por_nombre: 'Juan Pérez',
    fecha: '2026-08-01',
    ...over,
  };
}

function renderLista(role: 'admin' | 'tecnico' = 'admin') {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <ConfirmProvider>
        <EstablecimientosList role={role} statusFiltro={null} />
      </ConfirmProvider>
    </QueryClientProvider>,
  );
}

describe('EstablecimientosList / FilaEstablecimiento', () => {
  beforeEach(() => {
    mutateInfo.mockClear();
    mutateStatus.mockClear();
    mutateNombre.mockClear();
    mutateEliminar.mockClear();
  });

  it('sin establecimientos muestra el estado vacío', () => {
    DATA = [];
    renderLista();
    expect(screen.getByText(/Sin establecimientos en esta categoría/)).toBeTruthy();
  });

  it('renderiza una fila por establecimiento con sus datos', () => {
    DATA = [establecimiento(), establecimiento({ id: '2', nombre: 'Ferretería Vázquez' })];
    renderLista();
    expect(screen.getByText('Tienda Doña María')).toBeTruthy();
    expect(screen.getByText('Ferretería Vázquez')).toBeTruthy();
    expect(screen.getAllByText('Juan Pérez')).toHaveLength(2);
  });

  it('editar el nombre inline dispara la mutación con el valor nuevo', () => {
    DATA = [establecimiento()];
    renderLista();
    fireEvent.click(screen.getByText('Tienda Doña María'));
    const input = screen.getByDisplayValue('Tienda Doña María');
    fireEvent.change(input, { target: { value: 'Tienda La Nueva' } });
    fireEvent.blur(input);
    expect(mutateInfo).toHaveBeenCalledWith({ id: '1', nombre: 'Tienda La Nueva' });
  });

  it('cambiar el select de estado dispara la mutación de status', () => {
    DATA = [establecimiento()];
    renderLista();
    const select = screen.getByDisplayValue('Informal');
    fireEvent.change(select, { target: { value: 'formal' } });
    expect(mutateStatus).toHaveBeenCalledWith({ id: '1', status: 'formal' });
  });

  it('el botón eliminar (solo admin) pide confirmación y al aceptar dispara la mutación', async () => {
    DATA = [establecimiento()];
    renderLista('admin');
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Eliminar establecimiento' });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await waitFor(() => expect(mutateEliminar).toHaveBeenCalledWith('1'));
  });

  it('un técnico no ve el botón de eliminar', () => {
    DATA = [establecimiento()];
    renderLista('tecnico');
    expect(screen.queryByRole('button', { name: 'Eliminar' })).toBeNull();
  });
});

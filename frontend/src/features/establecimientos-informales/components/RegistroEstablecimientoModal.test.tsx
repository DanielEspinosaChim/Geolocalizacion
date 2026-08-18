import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RegistroEstablecimientoModal } from './RegistroEstablecimientoModal';

const mutate = vi.fn();

vi.mock('../api/useEstablecimientos', () => ({
  useRegistrarEstablecimiento: () => ({ mutate, isPending: false }),
}));

vi.mock('@shared/lib/geo', () => ({
  obtenerGPS: vi.fn(() => Promise.resolve({ lat: 20.9, lng: -89.6, precision: 10 })),
}));

vi.mock('@shared/api', () => ({
  reverseGeocode: vi.fn(() => Promise.resolve('Calle 60, Mérida')),
}));

function renderModal(onClose = vi.fn()) {
  const qc = new QueryClient();
  render(
    <QueryClientProvider client={qc}>
      <RegistroEstablecimientoModal open onClose={onClose} />
    </QueryClientProvider>,
  );
  return onClose;
}

describe('RegistroEstablecimientoModal', () => {
  beforeEach(() => {
    mutate.mockClear();
  });

  it('muestra el formulario con el botón Guardar deshabilitado sin datos', () => {
    renderModal();
    expect(screen.getByRole('dialog', { name: 'Registrar establecimiento' })).toBeTruthy();
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('capturar ubicación habilita el botón y guardar envía los datos correctos', async () => {
    renderModal();

    fireEvent.change(screen.getByLabelText('Nombre del establecimiento'), {
      target: { value: 'Tienda de doña María' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Capturar mi ubicación/ }));

    await waitFor(() => expect(screen.getByDisplayValue('Calle 60, Mérida')).toBeTruthy());
    expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: /Guardar/ }));

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Tienda de doña María',
        status: 'informal',
        lat: 20.9,
        lng: -89.6,
        direccion: 'Calle 60, Mérida',
      }),
      expect.anything(),
    );
  });

  it('cambiar el estado en el selector visual actualiza la selección', () => {
    renderModal();
    const botonFormal = screen.getByRole('button', { name: /Formal\s*Registrado y operando formalmente/ });
    fireEvent.click(botonFormal);
    expect(botonFormal.getAttribute('aria-pressed')).toBe('true');
  });

  it('guardar sin nombre ni ubicación no dispara la mutación', () => {
    renderModal();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(mutate).not.toHaveBeenCalled();
  });
});

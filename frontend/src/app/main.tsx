import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { initTheme } from '@core/theme';
import { ErrorBoundary } from './ErrorBoundary';
import { AppProviders } from './providers/AppProviders';
import { router } from './router';
// Fuentes self-hosted (la CSP solo permite font-src 'self'): Inter para texto,
// Montserrat para titulares (font-display del tema liquid glass).
import '@fontsource-variable/inter';
import '@fontsource-variable/montserrat';
import '../styles/index.css';

// El tema se aplica antes del primer render para que no haya flash claro→oscuro.
initTheme();

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('No existe el elemento #root');

// Sin <StrictMode>: su doble-invocación de efectos en dev deja mutaciones de
// TanStack Query (p. ej. calcular ruta) en isPending para siempre — el fetch
// real termina bien, pero el componente nunca vuelve a renderizar. No afecta
// producción (React quita las comprobaciones de StrictMode en el build).
createRoot(rootElement).render(
  <ErrorBoundary>
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  </ErrorBoundary>,
);

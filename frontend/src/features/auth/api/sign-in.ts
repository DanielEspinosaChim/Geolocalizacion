import { signInWithEmailAndPassword } from 'firebase/auth';
import { getFirebaseAuth } from '@core/auth';

/** Mensajes en español para los códigos de error de Firebase Auth. */
const ERROR_MESSAGES: Record<string, string> = {
  'auth/user-not-found': 'Usuario no encontrado',
  'auth/wrong-password': 'Contraseña incorrecta',
  'auth/invalid-email': 'Correo inválido',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
  'auth/invalid-credential': 'Correo o contraseña incorrectos',
  'auth/network-request-failed': 'Sin conexión. Revisa tu internet.',
};

export class SignInError extends Error {}

function translate(error: unknown): SignInError {
  const code = (error as { code?: string }).code ?? '';
  const fallback = error instanceof Error ? error.message : 'Error al iniciar sesión';
  return new SignInError(ERROR_MESSAGES[code] ?? fallback);
}

export async function signInWithEmail({ email, password }: { email: string; password: string }) {
  try {
    await signInWithEmailAndPassword(getFirebaseAuth(), email, password);
  } catch (error) {
    throw translate(error);
  }
}

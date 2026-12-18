'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail } from 'lucide-react';
import { api } from '@/lib/api';
import { useValidacionFormulario } from '@/lib/hooks/use-validacion-formulario';
import {
  email,
  primero,
  requerido,
  type ErroresFormulario,
} from '@/lib/validacion';
import {
  AvisoErrorFormulario,
  CampoError,
  claseCampo,
} from '@/components/ui/CampoError';

type FormularioRecuperar = { email: string };

const aliasErrores: Partial<Record<string, keyof FormularioRecuperar | '_general'>> = {
  'correo electrónico': 'email',
  correo: 'email',
  email: 'email',
};

export default function RecuperarPasswordPage() {
  const [form, setForm] = useState<FormularioRecuperar>({ email: '' });
  const [cargando, setCargando] = useState(false);
  const [confirmacion, setConfirmacion] = useState('');

  const validar = useCallback(
    (valores: FormularioRecuperar): ErroresFormulario<FormularioRecuperar> => {
      const errores: ErroresFormulario<FormularioRecuperar> = {};
      const mensaje = primero(
        requerido(valores.email, 'Ingresá tu correo electrónico'),
        email(valores.email),
      );
      if (mensaje) errores.email = mensaje;
      return errores;
    },
    [],
  );

  const {
    errores,
    tocados,
    enviado,
    errorGeneral,
    marcarTocado,
    validarCampo,
    validarTodo,
    aplicarErroresBackend,
  } = useValidacionFormulario<FormularioRecuperar>(validar);

  const errorEmail = enviado || tocados.email ? errores.email : undefined;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!validarTodo(form)) return;

    setCargando(true);
    setConfirmacion('');
    try {
      const res = await api.post('/auth/forgot-password', {
        email: form.email.trim(),
      });
      setConfirmacion(
        res.data?.message ||
          'Si el correo está registrado, enviamos un enlace para restablecer la contraseña.',
      );
    } catch (err: unknown) {
      aplicarErroresBackend(
        err,
        ['email', '_general'],
        aliasErrores,
        'No se pudo enviar el enlace. Intentá nuevamente.',
      );
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="prolimal-page flex min-h-screen items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-8 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-10">
          <div className="mb-8 text-center">
            <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-3xl bg-prolimal-ink-900 text-prolimal-sand-50 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900">
              <Mail className="h-6 w-6" />
            </span>
            <p className="prolimal-eyebrow">Recuperación de acceso</p>
            <h1 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
              Restablecé tu contraseña
            </h1>
            <p className="mt-2 text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Válido para clientes, administradores, ventas e inventario.
            </p>
          </div>

          <AvisoErrorFormulario mensaje={errorGeneral} />

          {confirmacion && (
            <div
              role="status"
              className="mb-4 rounded-xl border border-prolimal-teal-300 bg-prolimal-teal-50 px-4 py-3 text-sm font-semibold text-prolimal-teal-800 dark:border-prolimal-teal-500/40 dark:bg-prolimal-teal-500/10 dark:text-prolimal-teal-200"
            >
              {confirmacion}
            </div>
          )}

          <form noValidate onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block" htmlFor="recuperar-email">
                <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
                  Correo electrónico
                </span>
                <span className="relative block">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-prolimal-ink-400" />
                  <input
                    id="recuperar-email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    placeholder="vos@correo.com"
                    value={form.email}
                    onChange={e => {
                      const nuevo = { ...form, email: e.target.value };
                      setForm(nuevo);
                      validarCampo('email', nuevo);
                    }}
                    onBlur={() => marcarTocado('email')}
                    className={claseCampo(Boolean(errorEmail), 'prolimal-input pl-11')}
                    aria-invalid={Boolean(errorEmail)}
                    aria-describedby={errorEmail ? 'recuperar-email-error' : undefined}
                    required
                  />
                </span>
              </label>
              <CampoError mensaje={errorEmail} id="recuperar-email-error" />
            </div>

            <button type="submit" disabled={cargando} className="prolimal-btn-primary w-full">
              {cargando ? 'Enviando...' : 'Enviar enlace'}
              {!cargando && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <p className="mt-6 text-center text-xs font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
            El enlace llega al correo registrado y vence en menos de una hora.
          </p>
        </div>

        <p className="mt-6 text-center text-xs font-bold uppercase tracking-[0.14em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
          <Link href="/auth" className="text-prolimal-teal-700 hover:underline dark:text-prolimal-teal-300">
            <ArrowLeft className="mr-1 inline h-3.5 w-3.5" />
            Volver al inicio de sesión
          </Link>
        </p>
      </div>
    </main>
  );
}

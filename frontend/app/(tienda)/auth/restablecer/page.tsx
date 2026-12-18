'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowRight, Lock } from 'lucide-react';
import { api } from '@/lib/api';
import { useValidacionFormulario } from '@/lib/hooks/use-validacion-formulario';
import {
  longitudMaxima,
  longitudMinima,
  primero,
  requerido,
  type ErroresFormulario,
} from '@/lib/validacion';
import {
  AvisoErrorFormulario,
  CampoError,
  claseCampo,
} from '@/components/ui/CampoError';

type FormularioRestablecer = { password: string; confirmacion: string };

const aliasErrores: Partial<
  Record<string, keyof FormularioRestablecer | '_general'>
> = {
  contraseña: 'password',
  password: 'password',
  token: '_general',
  enlace: '_general',
};

function RestablecerContent() {
  const params = useSearchParams();
  const token = params.get('token') || '';

  const [form, setForm] = useState<FormularioRestablecer>({
    password: '',
    confirmacion: '',
  });
  const [cargando, setCargando] = useState(false);
  const [validando, setValidando] = useState(true);
  const [tokenValido, setTokenValido] = useState(false);
  const [completado, setCompletado] = useState(false);

  const validar = useCallback(
    (valores: FormularioRestablecer): ErroresFormulario<FormularioRestablecer> => {
      const errores: ErroresFormulario<FormularioRestablecer> = {};

      const mensajePassword = primero(
        requerido(valores.password, 'Ingresá la nueva contraseña'),
        longitudMinima(valores.password, 6, 'La contraseña debe tener al menos 6 caracteres'),
        longitudMaxima(valores.password, 100, 'La contraseña es demasiado larga'),
      );
      if (mensajePassword) errores.password = mensajePassword;

      const mensajeConfirmacion = primero(
        requerido(valores.confirmacion, 'Confirmá la nueva contraseña'),
        valores.password !== valores.confirmacion
          ? 'Las contraseñas no coinciden'
          : undefined,
      );
      if (mensajeConfirmacion) errores.confirmacion = mensajeConfirmacion;

      return errores;
    },
    [],
  );

  const {
    errores,
    tocados,
    enviado,
    errorGeneral,
    setErrorGeneral,
    marcarTocado,
    validarCampo,
    validarTodo,
    aplicarErroresBackend,
  } = useValidacionFormulario<FormularioRestablecer>(validar);

  useEffect(() => {
    let activo = true;
    const mensajeError = 'El enlace de recuperación no es válido o expiró. Solicitá uno nuevo.';

    if (!token) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setValidando(false);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setErrorGeneral(mensajeError);
      return;
    }

    api
      .post('/auth/validar-reset-token', { token })
      .then(res => {
        if (!activo) return;
        if (res.data?.valido) {
          setTokenValido(true);
        } else {
          setErrorGeneral(mensajeError);
        }
      })
      .catch(() => {
        if (activo) setErrorGeneral(mensajeError);
      })
      .finally(() => {
        if (activo) setValidando(false);
      });

    return () => {
      activo = false;
    };
  }, [token, setErrorGeneral]);

  const errorPassword = enviado || tocados.password ? errores.password : undefined;
  const errorConfirmacion =
    enviado || tocados.confirmacion ? errores.confirmacion : undefined;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!tokenValido || !validarTodo(form)) return;

    setCargando(true);
    try {
      await api.post('/auth/reset-password', {
        token,
        password: form.password,
      });
      setCompletado(true);
    } catch (err: unknown) {
      aplicarErroresBackend(
        err,
        ['password', 'confirmacion', '_general'],
        aliasErrores,
        'No se pudo actualizar la contraseña. Solicitá un enlace nuevo.',
      );
    } finally {
      setCargando(false);
    }
  };

  if (completado) {
    return (
      <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-8 text-center shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-10">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-3xl bg-prolimal-teal-100 text-prolimal-teal-700 dark:bg-prolimal-teal-500/15 dark:text-prolimal-teal-300">
          <Lock className="h-6 w-6" />
        </span>
        <p className="prolimal-eyebrow">Listo</p>
        <h1 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
          Contraseña actualizada
        </h1>
        <p className="mt-3 text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
          Ya podés ingresar con la nueva contraseña.
        </p>
        <Link href="/auth" className="prolimal-btn-primary mt-7 inline-flex w-full py-3">
          Ir al inicio de sesión
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  if (validando) {
    return (
      <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-10 text-center dark:border-prolimal-sand-100/10 dark:bg-card-dark">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-prolimal-ink-400">
          Validando enlace...
        </p>
      </div>
    );
  }

  if (!tokenValido) {
    return (
      <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-8 text-center dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-10">
        <p className="prolimal-eyebrow">Recuperación</p>
        <h1 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
          Enlace no disponible
        </h1>
        <AvisoErrorFormulario mensaje={errorGeneral} />
        <Link href="/auth/recuperar" className="prolimal-btn-primary mt-4 inline-flex w-full py-3">
          Pedir un enlace nuevo
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-8 shadow-[0_24px_60px_-46px_rgba(11,37,32,0.45)] dark:border-prolimal-sand-100/10 dark:bg-card-dark sm:p-10">
      <div className="mb-8 text-center">
        <span className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-3xl bg-prolimal-ink-900 text-prolimal-sand-50 dark:bg-prolimal-teal-400 dark:text-prolimal-ink-900">
          <Lock className="h-6 w-6" />
        </span>
        <p className="prolimal-eyebrow">Nueva contraseña</p>
        <h1 className="prolimal-display mt-2 text-3xl tracking-[-0.04em] text-prolimal-ink-900 dark:text-prolimal-sand-50">
          Elegí una contraseña
        </h1>
        <p className="mt-2 text-sm font-medium text-prolimal-ink-400 dark:text-prolimal-ink-300">
          Debe tener al menos 6 caracteres.
        </p>
      </div>

      <AvisoErrorFormulario mensaje={errorGeneral} />

      <form noValidate onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block" htmlFor="restablecer-password">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Nueva contraseña
            </span>
            <input
              id="restablecer-password"
              type="password"
              name="password"
              autoComplete="new-password"
              placeholder="Mínimo 6 caracteres"
              value={form.password}
              onChange={e => {
                const nuevo = { ...form, password: e.target.value };
                setForm(nuevo);
                validarCampo('password', nuevo);
              }}
              onBlur={() => marcarTocado('password')}
              className={claseCampo(Boolean(errorPassword), 'prolimal-input')}
              aria-invalid={Boolean(errorPassword)}
              aria-describedby={errorPassword ? 'restablecer-password-error' : undefined}
              required
            />
          </label>
          <CampoError mensaje={errorPassword} id="restablecer-password-error" />
        </div>

        <div>
          <label className="block" htmlFor="restablecer-confirmacion">
            <span className="mb-1.5 block text-[10px] font-bold uppercase tracking-[0.16em] text-prolimal-ink-400 dark:text-prolimal-ink-300">
              Confirmar contraseña
            </span>
            <input
              id="restablecer-confirmacion"
              type="password"
              name="confirmacion"
              autoComplete="new-password"
              placeholder="Repetí la contraseña"
              value={form.confirmacion}
              onChange={e => {
                const nuevo = { ...form, confirmacion: e.target.value };
                setForm(nuevo);
                validarCampo('confirmacion', nuevo);
              }}
              onBlur={() => marcarTocado('confirmacion')}
              className={claseCampo(Boolean(errorConfirmacion), 'prolimal-input')}
              aria-invalid={Boolean(errorConfirmacion)}
              aria-describedby={errorConfirmacion ? 'restablecer-confirmacion-error' : undefined}
              required
            />
          </label>
          <CampoError mensaje={errorConfirmacion} id="restablecer-confirmacion-error" />
        </div>

        <button type="submit" disabled={cargando} className="prolimal-btn-primary w-full">
          {cargando ? 'Guardando...' : 'Guardar contraseña'}
          {!cargando && <ArrowRight className="h-4 w-4" />}
        </button>
      </form>
    </div>
  );
}

export default function RestablecerPasswordPage() {
  return (
    <main className="prolimal-page flex min-h-screen items-center justify-center px-4 py-16">
      <div className="w-full max-w-md">
        <Suspense
          fallback={
            <div className="rounded-[2rem] border border-prolimal-ink-900/10 bg-card p-10 text-center dark:border-prolimal-sand-100/10 dark:bg-card-dark">
              <p className="text-sm font-bold uppercase tracking-[0.18em] text-prolimal-ink-400">
                Cargando...
              </p>
            </div>
          }
        >
          <RestablecerContent />
        </Suspense>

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

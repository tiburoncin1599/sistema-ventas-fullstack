const escaparHtml = (valor: string): string =>
  valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const asuntoResetPassword = 'Restablecé tu contraseña — PROLIMAC';

export function plantillaResetPassword({
  nombre,
  enlace,
}: {
  nombre: string;
  enlace: string;
}): string {
  const nombreSeguro = escaparHtml(nombre || 'usuario');
  const enlaceSeguro = escaparHtml(enlace);

  return `<!doctype html>
<html lang="es">
  <body style="margin:0;padding:24px;background:#f5f3ee;font-family:Arial,sans-serif;color:#0b2520;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:18px;">
      <tr><td style="padding:32px 32px 8px;font-size:12px;letter-spacing:.18em;font-weight:700;color:#1f6f63;">PROLIMAC</td></tr>
      <tr><td style="padding:8px 32px;font-size:24px;font-weight:700;">Hola, ${nombreSeguro}</td></tr>
      <tr><td style="padding:8px 32px;font-size:15px;line-height:1.6;">
        Recibimos una solicitud para restablecer tu contraseña. Usá el botón de abajo para elegir una nueva.
      </td></tr>
      <tr><td style="padding:24px 32px;">
        <a href="${enlaceSeguro}" style="display:inline-block;background:#0b2520;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:700;">
          Restablecer contraseña
        </a>
      </td></tr>
      <tr><td style="padding:0 32px;font-size:13px;line-height:1.6;color:#5c6b66;">
        El enlace vence pronto y solo puede usarse una vez. Si no fuiste vos, ignorá este correo: tu contraseña seguirá siendo la misma.
      </td></tr>
      <tr><td style="padding:20px 32px 32px;font-size:11px;color:#8a9691;word-break:break-all;">
        Si el botón no funciona, copiá este enlace en tu navegador:<br />${enlaceSeguro}
      </td></tr>
    </table>
  </body>
</html>`;
}

export function textoResetPassword({
  nombre,
  enlace,
}: {
  nombre: string;
  enlace: string;
}): string {
  return `Hola, ${nombre || 'usuario'}

Recibimos una solicitud para restablecer tu contraseña en PROLIMAC.
Abrí este enlace para elegir una nueva contraseña:

${enlace}

El enlace vence pronto y solo puede usarse una vez. Si no fuiste vos, ignorá este correo.`;
}

import { Injectable, Logger } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import {
  asuntoResetPassword,
  plantillaResetPassword,
  textoResetPassword,
} from './templates/reset-password';

export interface DatosResetPassword {
  email: string;
  nombre: string;
  enlace: string;
}

@Injectable()
export class CorreoService {
  private readonly logger = new Logger(CorreoService.name);

  async enviarResetPassword(datos: DatosResetPassword): Promise<void> {
    const host = process.env.SMTP_HOST;
    const usuario = process.env.SMTP_USER;
    const contrasena = process.env.SMTP_PASS;
    const puerto = Number(process.env.SMTP_PORT || 587);
    const remitente = process.env.MAIL_FROM || 'PROLIMAC <no-reply@prolimac.local>';

    if (!host || !usuario || !contrasena) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error(
          'SMTP no configurado: no se pudo enviar el correo de recuperación. ' +
            'Definí SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS y MAIL_FROM.',
        );
        return;
      }
      // Sin SMTP en desarrollo mostramos el enlace para poder probar el flujo.
      this.logger.warn(
        `SMTP no configurado. Enlace de recuperación (solo desarrollo): ${datos.enlace}`,
      );
      return;
    }

    const transportista = nodemailer.createTransport({
      host,
      port: puerto,
      secure:
        process.env.SMTP_SECURE === 'true' ||
        (!process.env.SMTP_SECURE && puerto === 465),
      auth: { user: usuario, pass: contrasena },
      connectionTimeout: 10000,
      greetingTimeout: 10000,
      socketTimeout: 10000,
    });

    await transportista.sendMail({
      from: remitente,
      to: datos.email,
      subject: asuntoResetPassword,
      html: plantillaResetPassword(datos),
      text: textoResetPassword(datos),
    });
  }
}

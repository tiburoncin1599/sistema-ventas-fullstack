import {
  Injectable,
  Logger,
  UnauthorizedException,
  BadRequestException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { UsuariosService } from '../usuarios/usuarios.service';
import { RefreshToken } from './refresh-token.entity';
import { PasswordResetToken } from './password-reset.entity';
import { CorreoService } from '../correo/correo.service';
import { ROLES, normalizarRol } from './roles.constant';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private usuariosService: UsuariosService,
    private jwtService: JwtService,
    @InjectRepository(RefreshToken)
    private refreshTokenRepo: Repository<RefreshToken>,
    @InjectRepository(PasswordResetToken)
    private passwordResetRepo: Repository<PasswordResetToken>,
    private correoService: CorreoService,
  ) {}

  private generarAccessToken(usuario: { id: number; rol: string }): string {
    return this.jwtService.sign({
      id: usuario.id,
      rol: normalizarRol(usuario.rol) ?? ROLES.CLIENTE,
    });
  }

  private async generarRefreshToken(usuarioId: number): Promise<string> {
    const token = crypto.randomBytes(40).toString('hex');
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 30);

    await this.refreshTokenRepo.save({
      usuario_id: usuarioId,
      token,
      expires_at: expiresAt,
    });

    return token;
  }

  private buildResponse(usuario: any, accessToken: string, refreshToken: string) {
    return {
      token: accessToken,
      refreshToken,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        email: usuario.email,
        rol: normalizarRol(usuario.rol) ?? ROLES.CLIENTE,
      },
    };
  }

  async registro(
    nombre: string,
    email: string,
    password: string,
    telefono: string,
    ubicacion: string,
    latitud?: number,
    longitud?: number,
  ) {
    const correo = email.trim().toLowerCase();
    const existe = await this.usuariosService.findByEmail(correo);
    if (existe) {
      throw new BadRequestException('El correo electrónico ya está registrado');
    }

    const hash = await bcrypt.hash(password, 10);
    let usuario;
    try {
      usuario = await this.usuariosService.crear({
        nombre: nombre.trim(),
        email: correo,
        password_hash: hash,
        telefono: telefono.trim(),
        ubicacion: ubicacion.trim(),
        latitud,
        longitud,
      });
    } catch (err) {
      // Protección ante una carrera entre dos registros concurrentes: el
      // índice único de `usuarios.email` también debe negar el segundo.
      if ((err as { code?: string })?.code === '23505') {
        throw new BadRequestException('El correo electrónico ya está registrado');
      }
      throw err;
    }

    const accessToken = this.generarAccessToken(usuario);
    const refreshToken = await this.generarRefreshToken(usuario.id);

    return this.buildResponse(usuario, accessToken, refreshToken);
  }

  async loginOGoogle(googleId: string, email: string, nombre: string) {
    let usuario = await this.usuariosService.findByEmail(email);
    if (usuario) {
      if (!usuario.google_id) {
        await this.usuariosService.actualizar(usuario.id, {
          google_id: googleId,
        });
      }
    } else {
      usuario = await this.usuariosService.crear({
        nombre,
        email: email.trim().toLowerCase(),
        google_id: googleId,
        password_hash: '',
      });
    }

    if (!usuario.activo) {
      throw new UnauthorizedException('Usuario inactivo. Contacte al administrador.');
    }

    const accessToken = this.generarAccessToken(usuario);
    const refreshToken = await this.generarRefreshToken(usuario.id);

    return this.buildResponse(usuario, accessToken, refreshToken);
  }

  async login(email: string, password: string) {
    const usuario = await this.usuariosService.findByEmail(email);
    if (!usuario) throw new UnauthorizedException('Credenciales incorrectas');
    if (!usuario.password_hash)
      throw new UnauthorizedException('Credenciales incorrectas');

    const valido = await bcrypt.compare(password, usuario.password_hash);
    if (!valido) throw new UnauthorizedException('Credenciales incorrectas');

    // Evita emitir un token que sería rechazado por JwtStrategy en cada
    // petición y que obligaría al cliente a cerrar la sesión de forma
    // inmediata (401 -> refresh fallido -> limpieza de credenciales).
    if (!usuario.activo) {
      throw new UnauthorizedException('Usuario inactivo. Contacte al administrador.');
    }

    const accessToken = this.generarAccessToken(usuario);
    const refreshToken = await this.generarRefreshToken(usuario.id);

    return this.buildResponse(usuario, accessToken, refreshToken);
  }

  async refresh(refreshTokenStr: string) {
    // Revocación atómica: si dos requests usan el mismo token en paralelo,
    // solo la primera logra revocarlo (protege la rotación de tokens)
    const revocacion = await this.refreshTokenRepo.update(
      { token: refreshTokenStr, revocado: false },
      { revocado: true },
    );
    if (!revocacion.affected) {
      throw new UnauthorizedException('Refresh token inválido');
    }

    const record = await this.refreshTokenRepo.findOne({
      where: { token: refreshTokenStr },
      relations: ['usuario'],
    });

    if (!record) throw new UnauthorizedException('Refresh token inválido');

    if (new Date() > record.expires_at) {
      throw new UnauthorizedException('Refresh token expirado');
    }

    const usuario = await this.usuariosService.findOne(record.usuario_id);
    if (!usuario || !usuario.activo) {
      throw new UnauthorizedException('Usuario no encontrado');
    }

    const accessToken = this.generarAccessToken(usuario);
    const newRefreshToken = await this.generarRefreshToken(usuario.id);

    return this.buildResponse(usuario, accessToken, newRefreshToken);
  }

  async logout(usuarioId: number) {
    await this.refreshTokenRepo.update(
      { usuario_id: usuarioId, revocado: false },
      { revocado: true },
    );
    return { message: 'Sesión cerrada correctamente' };
  }

  private hashToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private minutosExpiracionToken(): number {
    const configurado = Number(process.env.RESET_TOKEN_TTL_MINUTES || 30);
    return Number.isFinite(configurado) && configurado > 0
      ? Math.min(configurado, 1440)
      : 30;
  }

  /**
   * Solicitud de recuperación. Responde siempre lo mismo para no revelar qué
   * correos están registrados. Sirve para admin, ventas, inventario y clientes
   * porque todos están en `usuarios` y comparten un email único.
   */
  async solicitarReset(email: string, ip?: string, userAgent?: string) {
    const mensaje =
      'Si el correo está registrado, enviamos un enlace para restablecer la contraseña. Revisá tu bandeja de entrada.';
    const correo = email.trim().toLowerCase();
    const usuario = await this.usuariosService.findByEmail(correo);

    if (!usuario || !usuario.activo) return { message: mensaje };

    // Un solo enlace vigente por usuario.
    await this.passwordResetRepo.delete({
      usuario_id: usuario.id,
      usado_en: IsNull(),
    });

    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(
      Date.now() + this.minutosExpiracionToken() * 60 * 1000,
    );

    await this.passwordResetRepo.save({
      usuario_id: usuario.id,
      token_hash: this.hashToken(token),
      expires_at: expiresAt,
      ip: ip?.slice(0, 45) || null,
      user_agent: userAgent?.slice(0, 500) || null,
    });

    const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:3000').replace(
      /\/+$/,
      '',
    );
    const enlace = `${frontendUrl}/auth/restablecer?token=${encodeURIComponent(token)}`;

    try {
      await this.correoService.enviarResetPassword({
        email: usuario.email,
        nombre: usuario.nombre,
        enlace,
      });
    } catch (err) {
      // No filtramos al cliente si el correo falló: eso permitiría enumerar usuarios.
      this.logger.error(
        `No se pudo enviar el correo de recuperación al usuario ${usuario.id}`,
        err instanceof Error ? err.stack : String(err),
      );
    }

    return { message: mensaje };
  }

  /** Comprueba que el enlace exista, no esté usado y no haya vencido. */
  async validarToken(token: string): Promise<boolean> {
    if (!token || token.length > 200) return false;

    const registro = await this.passwordResetRepo.findOne({
      where: {
        token_hash: this.hashToken(token),
        usado_en: IsNull(),
        expires_at: MoreThan(new Date()),
      },
    });
    return Boolean(registro);
  }

  async restablecerPassword(token: string, password: string) {
    const mensajeError =
      'El enlace de recuperación no es válido o expiró. Solicitá uno nuevo.';
    if (!token || token.length > 200) {
      throw new BadRequestException(mensajeError);
    }

    const registro = await this.passwordResetRepo.findOne({
      where: { token_hash: this.hashToken(token), usado_en: IsNull() },
    });
    if (!registro || registro.expires_at.getTime() <= Date.now()) {
      throw new BadRequestException(mensajeError);
    }

    const hash = await bcrypt.hash(password, 10);

    // Reclamo atómico: dos usos concurrentes del mismo enlace no pueden
    // sobrescribir la contraseña dos veces.
    const reclamo = await this.passwordResetRepo.update(
      { id: registro.id, usado_en: IsNull() },
      { usado_en: new Date() },
    );
    if (!reclamo.affected) throw new BadRequestException(mensajeError);

    await this.usuariosService.actualizar(registro.usuario_id, {
      password_hash: hash,
    });
    // Cierra sesiones anteriores: se conservan los tokens de acceso ya
    // emitidos hasta su expiración, pero no se pueden renovar.
    await this.logout(registro.usuario_id);

    return {
      message: 'Contraseña actualizada. Ya podés iniciar sesión con la nueva contraseña.',
    };
  }
}

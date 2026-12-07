import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { UsuariosService } from '../usuarios/usuarios.service';
import { normalizarRol } from './roles.constant';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private usuariosService: UsuariosService,
    configService: ConfigService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    });
  }

  async validate(payload: { id: number; rol: string }) {
    const usuario = await this.usuariosService.findOne(payload.id);
    if (!usuario || !usuario.activo) throw new UnauthorizedException();
    return {
      id: usuario.id,
      rol: normalizarRol(usuario.rol) ?? usuario.rol,
      nombre: usuario.nombre,
    };
  }
}

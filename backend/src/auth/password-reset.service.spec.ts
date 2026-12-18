import * as crypto from 'crypto';
import * as bcrypt from 'bcryptjs';
import { AuthService } from './auth.service';

/**
 * Pruebas del flujo de recuperación sin levantar Nest ni la base de datos.
 * Usa mocks directos para poder ejecutarse de forma aislada:
 *   npx jest password-reset.service.spec.ts
 */
describe('AuthService — recuperación de contraseña', () => {
  let service: AuthService;
  let usuarios: { findByEmail: jest.Mock; actualizar: jest.Mock };
  let refreshRepo: { update: jest.Mock };
  let resetRepo: {
    delete: jest.Mock;
    save: jest.Mock;
    findOne: jest.Mock;
    update: jest.Mock;
  };
  let correo: { enviarResetPassword: jest.Mock };

  const hashToken = (token: string) =>
    crypto.createHash('sha256').update(token).digest('hex');

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.FRONTEND_URL = 'https://tienda.example';
    delete process.env.RESET_TOKEN_TTL_MINUTES;

    usuarios = { findByEmail: jest.fn(), actualizar: jest.fn() };
    refreshRepo = { update: jest.fn() };
    resetRepo = {
      delete: jest.fn(),
      save: jest.fn(async (data: unknown) => data),
      findOne: jest.fn(),
      update: jest.fn(),
    };
    correo = { enviarResetPassword: jest.fn() };

    service = new AuthService(
      usuarios as never,
      {} as never,
      refreshRepo as never,
      resetRepo as never,
      correo as never,
    );
  });

  it('no revela si el correo existe y no envía nada cuando no está registrado', async () => {
    usuarios.findByEmail.mockResolvedValue(null);

    const resultado = await service.solicitarReset('nadie@example.com');

    expect(resultado.message).toMatch(/Si el correo está registrado/);
    expect(resetRepo.delete).not.toHaveBeenCalled();
    expect(resetRepo.save).not.toHaveBeenCalled();
    expect(correo.enviarResetPassword).not.toHaveBeenCalled();
  });

  it('guarda solo el hash del token y envía el enlace al correo normalizado', async () => {
    usuarios.findByEmail.mockResolvedValue({
      id: 7,
      nombre: 'Ana',
      email: 'ana@example.com',
      activo: true,
    });

    await service.solicitarReset('  ANA@Example.com  ', '127.0.0.1', 'jest');

    expect(usuarios.findByEmail).toHaveBeenCalledWith('ana@example.com');
    expect(resetRepo.delete).toHaveBeenCalled();

    const guardado = resetRepo.save.mock.calls[0][0];
    expect(guardado.usuario_id).toBe(7);
    expect(guardado.token_hash).toMatch(/^[a-f0-9]{64}$/);

    const envio = correo.enviarResetPassword.mock.calls[0][0];
    expect(envio.email).toBe('ana@example.com');
    expect(envio.enlace).toContain('https://tienda.example/auth/restablecer?token=');

    const token = new URL(envio.enlace).searchParams.get('token') || '';
    expect(hashToken(token)).toBe(guardado.token_hash);
  });

  it('valora el token como válido solo cuando existe y no venció', async () => {
    const token = 'token-con-suficiente-longitud';
    resetRepo.findOne.mockResolvedValueOnce({ id: 1 }).mockResolvedValueOnce(null);

    expect(await service.validarToken(token)).toBe(true);
    expect(await service.validarToken(token)).toBe(false);
  });

  it('cambia la contraseña, marca el token como usado y revoca los refresh', async () => {
    const token = 'a'.repeat(64);
    const registro = {
      id: 11,
      usuario_id: 7,
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + 60_000),
      usado_en: null,
    };
    resetRepo.findOne.mockResolvedValue(registro);
    resetRepo.update.mockResolvedValue({ affected: 1 });
    refreshRepo.update.mockResolvedValue({ affected: 1 });

    const resultado = await service.restablecerPassword(token, 'nueva123');

    const actualizacion = usuarios.actualizar.mock.calls[0];
    expect(actualizacion[0]).toBe(7);
    expect(actualizacion[1].password_hash).not.toBe('nueva123');
    expect(await bcrypt.compare('nueva123', actualizacion[1].password_hash)).toBe(true);

    expect(resetRepo.update).toHaveBeenCalledWith(
      { id: 11, usado_en: expect.anything() },
      { usado_en: expect.any(Date) },
    );
    expect(refreshRepo.update).toHaveBeenCalled();
    expect(resultado.message).toMatch(/Contraseña actualizada/);
  });

  it('rechaza un enlace que ya fue reclamado', async () => {
    const token = 'b'.repeat(64);
    resetRepo.findOne.mockResolvedValue({
      id: 12,
      usuario_id: 7,
      token_hash: hashToken(token),
      expires_at: new Date(Date.now() + 60_000),
      usado_en: null,
    });
    resetRepo.update.mockResolvedValue({ affected: 0 });

    await expect(service.restablecerPassword(token, 'nueva123')).rejects.toThrow(
      /no es válido o expiró/,
    );
    expect(usuarios.actualizar).not.toHaveBeenCalled();
    expect(refreshRepo.update).not.toHaveBeenCalled();
  });
});

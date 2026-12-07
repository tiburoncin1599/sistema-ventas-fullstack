import { expect, test } from '@playwright/test';
import { rutaEstado } from './support/auth';
import { BACKEND_URL, FRONTEND_URL } from './support/env';

test.describe('Monitoreo de usuarios (smoke)', () => {
  test.use({ storageState: rutaEstado('admin') });

  test('el admin ve el panel y el tracker registra visitas', async ({ page }) => {
    const visitas: string[] = [];
    page.on('request', (req) => {
      if (
        req.method() === 'POST' &&
        req.url().endsWith('/monitoreo/visitas')
      ) {
        visitas.push(req.postData() ?? '');
      }
    });

    const respuestaResumen = page.waitForResponse(
      (res) => res.url().includes('/monitoreo/resumen') && res.status() === 200,
    );

    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { name: 'Panel de Administración' }),
    ).toBeVisible();
    await expect(
      page.getByRole('link', { name: 'Monitoreo' }).first(),
    ).toBeVisible();

    await page.goto('/admin/monitoreo');
    await expect(page).toHaveURL(/\/admin\/monitoreo$/);
    await expect(page.getByText('Auditoría de uso')).toBeVisible();
    await expect(
      page.getByText('Visitas registradas', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('Usuarios activos', { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText('¿A qué horas usan el sistema?'),
    ).toBeVisible();

    // El resumen debe responder 200 con datos reales.
    const resumen = await respuestaResumen;
    expect(resumen.status()).toBe(200);

    // Navegar a otra pantalla debe disparar el tracker (POST silencioso).
    await page.goto('/admin/productos');
    await expect(page).toHaveURL(/\/admin\/productos$/);
    await page.waitForTimeout(1200);

    expect(visitas.length).toBeGreaterThan(0);
    expect(visitas.some((body) => body.includes('/admin/monitoreo'))).toBe(true);
  });

  test.describe('vendedor', () => {
    test.use({ storageState: rutaEstado('ventas') });

    test('no puede entrar al monitoreo', async ({ page }) => {
      await page.goto('/admin/monitoreo');
      await expect(page).toHaveURL(`${FRONTEND_URL}/`);
    });
  });
});

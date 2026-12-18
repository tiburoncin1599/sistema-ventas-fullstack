# Recuperación de contraseña y cambio `confirmado → entregado`

## 1. Pedidos confirmados ya pueden marcarse como entregados

Antes `confirmado` solo permitía `enviado` o `cancelado`. Se habilitó `entregado`
en las tres tablas que replican la regla:

- `backend/src/pedidos/pedidos.service.ts`
- `frontend/app/admin/pedidos/page.tsx`
- `frontend/app/ventas/pedidos/page.tsx`

No cambió el DTO (`entregado` ya era válido) ni hizo falta migración. Al llegar a
`entregado` se ejecuta igual el descuento de stock, Kardex y auditoría, y se
registra el historial del pedido.

## 2. Recuperación de contraseña

Aplica a **admin, ventas, inventario y clientes** con un mismo flujo, porque los
cuatro comparten la tabla `usuarios` y un correo único. No se filtra por rol.

### Endpoints

| Método | Ruta | Uso |
|---|---|---|
| `POST` | `/auth/forgot-password` | Envía el enlace. Siempre responde `202` con el mismo mensaje. |
| `POST` | `/auth/validar-reset-token` | Comprueba que el enlace sea válido antes de mostrar el formulario. |
| `POST` | `/auth/reset-password` | Guarda la nueva contraseña (mínimo 6 caracteres). |

### Páginas

- `/auth/recuperar` — pedir el enlace.
- `/auth/restablecer?token=...` — elegir la nueva contraseña.

Hay enlaces en `/auth` (modo login) y en `/ventas/login`.

### Configuración SMTP

Agregar a `.env` (local) o `.env.production` (producción):

```env
SMTP_HOST=smtp.tu-proveedor.example
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=tu-usuario
SMTP_PASS=tu-password
MAIL_FROM=PROLIMAC <no-reply@tu-dominio.example>
RESET_TOKEN_TTL_MINUTES=30
FRONTEND_URL=https://tu-dominio.example
```

- `FRONTEND_URL` debe apuntar al frontend; el correo usa
  `${FRONTEND_URL}/auth/restablecer?token=...`.
- Sin SMTP configurado, en **desarrollo** el backend imprime el enlace en la
  consola para poder probar. En **producción** registra un error; hay que
  configurar SMTP para que los usuarios reciban el correo.
- La migración `1717000000032-CreatePasswordResetTokens.ts` crea la tabla y se
  ejecuta automáticamente al arrancar el backend.

### Seguridad

- El token tiene 256 bits de entropía; en la BD solo se guarda su SHA-256.
- Vence en 30 minutos por defecto (máximo 1440) y es de un solo uso.
- Pedir un enlace nuevo invalida los anteriores del mismo usuario.
- Tras el cambio se revocan los refresh tokens; los access tokens ya emitidos
  expiran según la configuración JWT vigente (7 días).

## 3. Neon dentro de Docker: `ETIMEDOUT` por IPv6

Síntoma: desde Windows `Test-NetConnection <host-neon> -Port 5432` daba
`TcpTestSucceeded: True`, pero el backend devolvía `500` con
`AggregateError [ETIMEDOUT] ...:5432` y `ENETUNREACH` a una IP `2600:...`.

Causa: el hostname pooler de Neon publica registros A y AAAA. La red bridge de
Docker no tiene ruta IPv6, y Node 22 elegía el AAAA primero, por lo que la
conexión de `pg` expiraba antes de intentar IPv4. No era un problema de Neon ni
de las credenciales: conectando a las IPs IPv4 directamente funcionaba.

Solución aplicada en `backend/src/main.ts`, antes de crear la app:

```ts
dns.setDefaultResultOrder('ipv4first');
net.setDefaultAutoSelectFamily(false);
```

Verificación realizada:

- `getent ahosts <host-neon>` muestra 3 IPv4 y 3 IPv6.
- Desde el contenedor: IPv4 `:5432` → OK; IPv6 `:5432` → `ENETUNREACH`.
- Con el fix: TCP OK y `PG_OK [{"ok":1}]` con TLS (`DB_SSL=true`).
- `/health` y las consultas `/pedidos` ya no dan 500.
- La migración `CreatePasswordResetTokens1717000000032` quedó aplicada en Neon.

Nota: `/health` solo responde un JSON fijo, no comprueba la BD, así que el
estado `healthy` de Docker no garantiza que Neon responda.

## 4. Verificación

### Prueba rápida

```bash
npm run build
npx jest password-reset.service.spec.ts --runInBand
```

Para probar el correo sin proveedor SMTP: dejar `SMTP_*` vacío, levantar el
backend en desarrollo, pedir un enlace desde `/auth/recuperar` y copiar el
enlace que aparece en la consola del backend.

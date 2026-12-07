// El guard SSE vive ahora en `auth/` para poder reutilizarlo en otros módulos
// (por ejemplo solicitudes de producto). Se mantiene este re-export para no
// romper importaciones existentes.
export { JwtSseGuard } from '../auth/jwt-sse.guard';

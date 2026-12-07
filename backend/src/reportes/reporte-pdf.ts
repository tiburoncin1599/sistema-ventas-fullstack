import { existsSync } from 'fs';
import type { Configuracion } from '../configuracion/configuracion.entity';
import {
  instalarMarcaAgua,
  rutaLogoLocal,
} from '../common/pdf-watermark';

type DocumentoPDF = typeof import('pdfkit');

const VERDE = '#0b5c3f';
const GRIS = '#5f6b66';
const TINTA = '#24332d';

/** Columnas monetarias que deben llevar el prefijo `Bs` en el PDF. */
const COLUMNAS_MONTO = new Set([
  'total_vendido',
  'total_ingresos',
  'total_gastado',
  'ingresos',
  'costo',
  'utilidad',
  'utilidad_bruta',
  'ganancia',
  'ticket_promedio',
  'promedio_ticket',
  'total',
  'monto',
]);

function textoCelda(columna: string, valor: unknown): string {
  const texto = valor == null ? '' : String(valor);
  if (!COLUMNAS_MONTO.has(columna) || !texto) return texto;
  const numero = Number(valor);
  return Number.isFinite(numero) && !texto.trim().startsWith('Bs')
    ? `Bs${numero.toFixed(2)}`
    : texto;
}

function fechaVisible(valor?: string | null): string | null {
  if (!valor) return null;
  const fecha = new Date(valor.length === 10 ? `${valor}T00:00:00` : valor);
  if (Number.isNaN(fecha.getTime())) return valor;
  return fecha.toLocaleDateString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
}

function periodoTexto(desde?: string, hasta?: string): string {
  const inicio = fechaVisible(desde);
  const fin = fechaVisible(hasta);
  if (inicio && fin) return `${inicio} al ${fin}`;
  if (inicio) return `Desde ${inicio}`;
  if (fin) return `Hasta ${fin}`;
  return 'Todo el histórico';
}

function resolverLogo(configuracion?: Configuracion | null): string | null {
  const configurado = configuracion?.logo_url;
  if (configurado) {
    try {
      if (existsSync(configurado)) return configurado;
    } catch {
      // Si la ruta configurada no es local, se usa el logo del sistema.
    }
  }
  return rutaLogoLocal();
}

export interface OpcionesPdfReporte {
  data: Record<string, unknown>[];
  titulo: string;
  desde?: string;
  hasta?: string;
  configuracion?: Configuracion | null;
}

/** Encabezado común a todas las páginas del reporte. */
function dibujarCabecera(
  doc: DocumentoPDF,
  opciones: OpcionesPdfReporte,
): void {
  const cfg = opciones.configuracion;
  const empresa = cfg?.nombre_empresa || 'PROLIMAC SRL';
  const anchoPagina = doc.page.width;
  const x = 30;
  const ancho = anchoPagina - 60;

  doc.save();
  doc.rect(x, 30, ancho, 88).fill('#eef5f1');

  const logo = resolverLogo(cfg);
  let xTexto = x + 12;
  if (logo) {
    try {
      doc.image(logo, x + 10, 40, {
        fit: [58, 58],
        align: 'center',
        valign: 'center',
      });
      xTexto = x + 82;
    } catch {
      xTexto = x + 12;
    }
  }

  const anchoDerecha = 132;
  const xDerecha = x + ancho - anchoDerecha;
  const anchoIzquierda = Math.max(120, xDerecha - xTexto - 12);

  doc
    .font('Helvetica-Bold')
    .fontSize(14)
    .fillColor(VERDE)
    .text(empresa, xTexto, 39, {
      width: anchoIzquierda,
      height: 17,
      ellipsis: true,
      lineBreak: false,
    });

  const detalles = [
    cfg?.nit ? `NIT: ${cfg.nit}` : null,
    cfg?.direccion,
    cfg?.telefono ? `Tel.: ${cfg.telefono}` : null,
    cfg?.email_empresa,
  ].filter((valor): valor is string => Boolean(valor));

  if (detalles.length > 0) {
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor(GRIS)
      .text(detalles.join('  ·  '), xTexto, 58, {
        width: anchoIzquierda,
        height: 10,
        ellipsis: true,
        lineBreak: false,
      });
  }

  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(VERDE)
    .text(opciones.titulo, xTexto, 75, {
      width: anchoIzquierda,
      height: 16,
      ellipsis: true,
      lineBreak: false,
    });

  const generado = new Date().toLocaleString('es-BO', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  doc
    .font('Helvetica')
    .fontSize(7)
    .fillColor(GRIS)
    .text('GENERADO', xDerecha, 39, {
      width: anchoDerecha,
      align: 'right',
      lineBreak: false,
    })
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(TINTA)
    .text(generado, xDerecha, 49, {
      width: anchoDerecha,
      align: 'right',
      lineBreak: false,
    })
    .font('Helvetica')
    .fontSize(7)
    .fillColor(GRIS)
    .text('PERÍODO', xDerecha, 68, {
      width: anchoDerecha,
      align: 'right',
      lineBreak: false,
    })
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(TINTA)
    .text(periodoTexto(opciones.desde, opciones.hasta), xDerecha, 78, {
      width: anchoDerecha,
      align: 'right',
      height: 18,
      ellipsis: true,
      lineBreak: false,
    });

  doc.restore();
  // El contenido siempre arranca debajo de la cabecera.
  doc.y = doc.page.margins.top;
}

/** Pie de página con empresa y numeración "Página X de Y". */
function dibujarPie(
  doc: DocumentoPDF,
  pagina: number,
  totalPaginas: number,
  opciones: OpcionesPdfReporte,
): void {
  const empresa = opciones.configuracion?.nombre_empresa || 'PROLIMAC SRL';
  const anchoPagina = doc.page.width;
  const y = doc.page.height - 46;

  // El pie vive dentro del margen inferior. Si se deja el margen normal,
  // PDFKit interpreta que el texto no cabe y agrega una página nueva por
  // cada línea, partiendo el pie en varias hojas. Se anula el margen sólo
  // mientras se dibuja y luego se restaura.
  const margenInferior = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;

  doc.save();
  doc
    .strokeColor('#d9e2dd')
    .lineWidth(0.5)
    .moveTo(30, y - 8)
    .lineTo(anchoPagina - 30, y - 8)
    .stroke();
  doc
    .font('Helvetica')
    .fontSize(7.5)
    .fillColor('#7a847f')
    .text(
      `${empresa} · Reporte generado por el sistema de ventas`,
      30,
      y,
      { width: anchoPagina - 210, lineBreak: false, ellipsis: true },
    )
    .font('Helvetica-Bold')
    .text(`Página ${pagina} de ${totalPaginas}`, anchoPagina - 180, y, {
      width: 150,
      align: 'right',
      lineBreak: false,
    });
  doc.restore();
  doc.page.margins.bottom = margenInferior;
}

/**
 * Genera el PDF completo en memoria. Se usa `bufferPages` para poder escribir
 * el pie con la numeración real una vez conocida la cantidad de páginas.
 */
export async function generarPdfReporte(
  opciones: OpcionesPdfReporte,
): Promise<Buffer> {
  const PDFDocument = (await import('pdfkit')).default;
  const doc = new PDFDocument({
    size: 'A4',
    margins: { top: 128, bottom: 72, left: 30, right: 30 },
    bufferPages: true,
    info: {
      Title: opciones.titulo,
      Author: opciones.configuracion?.nombre_empresa || 'PROLIMAC SRL',
      Subject: 'Reporte del sistema de ventas',
    },
  });

  const chunks: Buffer[] = [];

  return new Promise<Buffer>((resolve, reject) => {
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      instalarMarcaAgua(doc);

      const cabecera = () => dibujarCabecera(doc, opciones);
      doc.on('pageAdded', cabecera);
      cabecera();

      const anchoContenido = doc.page.width - 60;
      const headers =
        opciones.data.length > 0 ? Object.keys(opciones.data[0]) : [];
      const colWidth = headers.length
        ? Math.min(150, anchoContenido / headers.length)
        : anchoContenido;

      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor(GRIS)
        .text(
          `Registros encontrados: ${opciones.data.length}`,
          30,
          doc.y,
          { width: anchoContenido },
        );
      doc.moveDown(0.7);

      if (headers.length === 0) {
        doc
          .font('Helvetica')
          .fontSize(10)
          .fillColor(GRIS)
          .text('Sin datos para el período seleccionado.', 30, doc.y, {
            width: anchoContenido,
            align: 'center',
          });
      } else {
        const yEncabezado = doc.y;
        doc.rect(30, yEncabezado, anchoContenido, 18).fill('#dfeae4');
        doc.font('Helvetica-Bold').fontSize(7).fillColor(VERDE);
        headers.forEach((header, index) => {
          doc.text(header, 32 + index * colWidth, yEncabezado + 5, {
            width: Math.max(20, colWidth - 4),
            height: 10,
            ellipsis: true,
            lineBreak: false,
          });
        });
        doc.y = yEncabezado + 20;

        opciones.data.forEach((row, rowIndex) => {
          const valores = headers.map((header) =>
            textoCelda(header, row[header]),
          );

          doc.font('Helvetica').fontSize(7);
          const altos = valores.map((valor) =>
            doc.heightOfString(valor || ' ', {
              width: Math.max(20, colWidth - 4),
            }),
          );
          const altoFila = Math.max(...altos, 8) + 4;
          const limite = doc.page.height - doc.page.margins.bottom - 8;

          if (doc.y + altoFila > limite) {
            doc.addPage();
          }

          const yFila = doc.y;
          if (rowIndex % 2 === 1) {
            doc.rect(30, yFila, anchoContenido, altoFila).fill('#f7faf8');
          }

          doc.font('Helvetica').fontSize(7).fillColor(TINTA);
          headers.forEach((_header, index) => {
            doc.text(valores[index], 32 + index * colWidth, yFila, {
              width: Math.max(20, colWidth - 4),
              align: 'left',
            });
          });

          doc.y = yFila + altoFila;
        });
      }

      const rango = doc.bufferedPageRange();
      for (let i = rango.start; i < rango.start + rango.count; i++) {
        doc.switchToPage(i);
        dibujarPie(doc, i + 1, rango.count, opciones);
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
}

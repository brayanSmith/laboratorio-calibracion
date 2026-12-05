import { ChevronDown, Download } from 'lucide-react';
import { toast } from 'sonner';
import { etiquetasEstadoCompra } from '@/components/compras/estado-compra-badge';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { descargarCsv } from '@/lib/exportar-csv';
import type { ColumnaExportar } from '@/lib/exportar-csv';
import { mostrarFecha } from '@/lib/fechas';
import type { Compra, DetalleCompra } from '@/types';

/** Un ítem de una compra: cada fila del archivo exportado. */
type FilaExportada = { compra: Compra; detalle: DetalleCompra };

const fecha = (valor: string | null) => mostrarFecha(valor) ?? '';

/**
 * Mismas columnas (y en el mismo orden) que la importación de compras, para que el archivo
 * se pueda editar y volver a importar; Descripción y Estado son solo informativas.
 */
const COLUMNAS: ColumnaExportar<FilaExportada>[] = [
    { titulo: 'Solped', valor: ({ compra }) => compra.solped },
    { titulo: 'Posición (ítem)', valor: ({ detalle }) => detalle.indice },
    { titulo: 'Material', valor: ({ detalle }) => detalle.item_codigo },
    { titulo: 'Descripción', valor: ({ detalle }) => detalle.item_nombre },
    {
        titulo: 'Cantidad solicitada',
        valor: ({ detalle }) => detalle.cantidad_solicitada,
    },
    // 0 mientras no se ha recibido, como lo exporta el sistema de compras.
    {
        titulo: 'Cantidad recibida',
        valor: ({ detalle }) => detalle.cantidad_recibida ?? 0,
    },
    {
        titulo: 'Fecha liberación Solped',
        valor: ({ compra }) => fecha(compra.fecha_liberacion_solped),
    },
    { titulo: 'Número OC', valor: ({ detalle }) => detalle.numero_oc },
    {
        titulo: 'Fecha liberación OC',
        valor: ({ detalle }) => fecha(detalle.fecha_liberacion_oc),
    },
    {
        titulo: 'Fecha estimada entrega',
        valor: ({ compra, detalle }) =>
            fecha(
                detalle.fecha_estimada_entrega ?? compra.fecha_estimada_entrega,
            ),
    },
    {
        titulo: 'Fecha recepción',
        valor: ({ detalle }) => fecha(detalle.fecha_recepcion),
    },
    { titulo: 'Nota ingreso', valor: ({ detalle }) => detalle.nota_ingreso },
    {
        titulo: 'Código solicitante',
        valor: ({ compra }) => compra.cod_solicitante,
    },
    {
        titulo: 'Estado',
        valor: ({ detalle }) => etiquetasEstadoCompra[detalle.estado_item],
    },
];

/**
 * Botón "Exportar" de Compras: descarga en CSV un ítem por fila, de las compras con OC
 * pendiente o de todas.
 */
export default function ExportarCompras({ compras }: { compras: Compra[] }) {
    const exportar = (soloOcPendiente: boolean) => {
        const elegidas = soloOcPendiente
            ? compras.filter(
                  (compra) => compra.estado_compra === 'OC_PENDIENTE',
              )
            : compras;

        if (elegidas.length === 0) {
            toast.info(
                soloOcPendiente
                    ? 'No hay compras con OC pendiente para exportar.'
                    : 'No hay compras para exportar.',
            );

            return;
        }

        const hoy = new Date().toISOString().slice(0, 10);

        descargarCsv(
            soloOcPendiente ? `compras-oc-pendiente-${hoy}` : `compras-${hoy}`,
            COLUMNAS,
            elegidas.flatMap((compra) =>
                compra.detalles.map((detalle) => ({ compra, detalle })),
            ),
        );
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button variant="outline" data-test="compras-exportar-button">
                    <Download /> Exportar <ChevronDown className="opacity-60" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
                <DropdownMenuItem
                    onSelect={() => exportar(true)}
                    data-test="compras-exportar-oc-pendiente"
                >
                    Solo OC pendiente
                </DropdownMenuItem>
                <DropdownMenuItem
                    onSelect={() => exportar(false)}
                    data-test="compras-exportar-todo"
                >
                    Exportar todo
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

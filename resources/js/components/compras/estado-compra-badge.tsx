import { Badge } from '@/components/ui/badge';
import type { EstadoCompra } from '@/types';

export const etiquetasEstadoCompra: Record<EstadoCompra, string> = {
    SOLPED_SIN_LIBERAR: 'Solped sin liberar',
    OC_PENDIENTE: 'OC pendiente',
    ENTREGA_PENDIENTE: 'Entrega pendiente',
    ENTREGA_PARCIAL: 'Entrega parcial',
    ENTREGA_FINALIZADA: 'Entrega finalizada',
};

const clasesEstado: Record<EstadoCompra, string> = {
    SOLPED_SIN_LIBERAR:
        'border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-500/40 dark:bg-slate-500/15 dark:text-slate-300',
    OC_PENDIENTE:
        'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300',
    ENTREGA_PENDIENTE:
        'border-blue-300 bg-blue-50 text-blue-800 dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300',
    ENTREGA_PARCIAL:
        'border-orange-300 bg-orange-50 text-orange-800 dark:border-orange-500/40 dark:bg-orange-500/15 dark:text-orange-300',
    ENTREGA_FINALIZADA: 'border-transparent bg-emerald-700 text-white',
};

/** Etiqueta con el estado de una compra o de uno de sus ítems. */
export default function EstadoCompraBadge({
    estado,
}: {
    estado: EstadoCompra;
}) {
    return (
        <Badge
            variant="outline"
            className={`${clasesEstado[estado]} whitespace-nowrap`}
            data-test="estado-compra-badge"
        >
            {etiquetasEstadoCompra[estado]}
        </Badge>
    );
}

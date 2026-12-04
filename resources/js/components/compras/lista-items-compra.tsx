import { ChevronDown, ChevronUp, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import type { DetalleCompra } from '@/types';

/** Cuántos ítems se ven antes de "Ver más". */
const VISIBLES = 3;

/** Se recibió algo, pero menos de lo solicitado. */
function esIncompleto(detalle: DetalleCompra): boolean {
    return detalle.estado_item === 'ENTREGA_PARCIAL';
}

/**
 * Ítems de una compra en la celda de la tabla: una lista con lo recibido / lo solicitado
 * de cada uno. Los que llegaron incompletos se resaltan y van primero, para que no
 * queden escondidos tras "Ver más". Si son muchos, solo se ven los primeros y el resto
 * se despliega con "Ver más", para que la fila no crezca sin fin.
 */
export default function ListaItemsCompra({
    detalles,
}: {
    detalles: DetalleCompra[];
}) {
    const [expandida, setExpandida] = useState(false);
    // sort es estable: dentro de cada grupo se conserva el orden de la compra.
    const ordenados = [...detalles].sort(
        (a, b) => Number(esIncompleto(b)) - Number(esIncompleto(a)),
    );
    const ocultos = ordenados.length - VISIBLES;
    const visibles = expandida ? ordenados : ordenados.slice(0, VISIBLES);

    return (
        <div className="min-w-48 text-xs">
            <ul className="space-y-0.5">
                {visibles.map((detalle) => {
                    if (!esIncompleto(detalle)) {
                        return (
                            <li
                                key={detalle.id}
                                className="flex items-center gap-1.5 truncate"
                            >
                                <span className="size-1 shrink-0 rounded-full bg-muted-foreground" />
                                <span className="truncate font-medium">
                                    {detalle.item_nombre}
                                </span>
                                <span className="text-muted-foreground tabular-nums">
                                    {detalle.cantidad_recibida ?? 0}/
                                    {detalle.cantidad_solicitada}
                                </span>
                            </li>
                        );
                    }

                    const faltan =
                        detalle.cantidad_solicitada -
                        (detalle.cantidad_recibida ?? 0);

                    return (
                        <li
                            key={detalle.id}
                            className="-mx-1 flex items-center gap-1.5 truncate rounded bg-orange-50 px-1 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300"
                            title={`Entrega incompleta: faltan ${faltan}`}
                            data-test="compra-item-incompleto"
                        >
                            <TriangleAlert className="size-3 shrink-0" />
                            <span className="truncate font-medium">
                                {detalle.item_nombre}
                            </span>
                            <span className="font-semibold tabular-nums">
                                {detalle.cantidad_recibida ?? 0}/
                                {detalle.cantidad_solicitada}
                            </span>
                        </li>
                    );
                })}
            </ul>

            {ocultos > 0 ? (
                <button
                    type="button"
                    className="mt-1 inline-flex items-center gap-0.5 font-medium text-primary hover:underline"
                    onClick={() => setExpandida((actual) => !actual)}
                    aria-expanded={expandida}
                    data-test="compra-items-ver-mas"
                >
                    {expandida ? (
                        <>
                            Ver menos <ChevronUp className="h-3 w-3" />
                        </>
                    ) : (
                        <>
                            Ver {ocultos} más{' '}
                            <ChevronDown className="h-3 w-3" />
                        </>
                    )}
                </button>
            ) : null}
        </div>
    );
}

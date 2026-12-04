<?php

namespace App\Enums;

/**
 * Estado de una compra y de cada uno de sus ítems (detalle_compras). No se elige: se
 * calcula con los datos registrados (ver Compra::calcularEstado() y
 * DetalleCompra::calcularEstado()).
 */
enum EstadoCompra: string
{
    /** Hay código de Solped, pero aún no tiene fecha de liberación. */
    case SolpedSinLiberar = 'SOLPED_SIN_LIBERAR';

    /** La Solped ya está liberada, pero aún no hay número de OC. */
    case OcPendiente = 'OC_PENDIENTE';

    /** Ya hay número de OC, pero aún no se ha recibido nada. */
    case EntregaPendiente = 'ENTREGA_PENDIENTE';

    /** Se recibió menos de lo solicitado. */
    case EntregaParcial = 'ENTREGA_PARCIAL';

    /** Se recibió todo lo solicitado. */
    case EntregaFinalizada = 'ENTREGA_FINALIZADA';

    /**
     * Get the label shown in the tables.
     */
    public function label(): string
    {
        return match ($this) {
            self::SolpedSinLiberar => 'Solped sin liberar',
            self::OcPendiente => 'OC pendiente',
            self::EntregaPendiente => 'Entrega pendiente',
            self::EntregaParcial => 'Entrega parcial',
            self::EntregaFinalizada => 'Entrega finalizada',
        };
    }

    /**
     * Whether something was already delivered, so it counts as an entrada del ítem.
     */
    public function cuentaComoEntrada(): bool
    {
        return $this === self::EntregaParcial || $this === self::EntregaFinalizada;
    }
}

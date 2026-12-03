import type { ReactNode } from 'react';
import { CeldaEquipo } from '@/components/equipos/celdas-equipo';
import type { EquipoAgendarItem } from '@/types';

/**
 * Datos del equipo en las modales de agendar (mantenimiento, calibración y despachos):
 * lo mismo que la columna "Equipo" de las tablas (código, tipo, Tipo A/B, modelo y
 * serie), más el cliente y su ubicación. `children` va junto al equipo (ej. etiquetas).
 */
export default function EquipoAgendarResumen({
    equipo,
    children,
}: {
    equipo: EquipoAgendarItem;
    children?: ReactNode;
}) {
    return (
        <div className="flex items-start justify-between gap-2 text-sm">
            <div className="min-w-0 space-y-0.5">
                <CeldaEquipo
                    codigo={equipo.codigo}
                    tipo={equipo.tipo_equipo.nombre}
                    clase={equipo.tipo_equipo.tipo_mantenimiento}
                    modelo={equipo.modelo}
                    serie={equipo.numero_serie}
                />
                <p
                    className="text-xs text-muted-foreground"
                    data-test="equipo-agendar-ubicacion"
                >
                    Cliente: {equipo.cliente?.nombre ?? '—'} · Área:{' '}
                    {equipo.area?.nombre ?? '—'} · Bahía:{' '}
                    {equipo.bahia?.nombre ?? '—'}
                </p>
            </div>
            {children}
        </div>
    );
}

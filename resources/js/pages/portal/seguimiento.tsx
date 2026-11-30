import { Head } from '@inertiajs/react';
import Heading from '@/components/heading';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_SEGUIMIENTO } from '@/lib/recorridos-portal';
import { ContenidoSeguimientoBahias } from '@/pages/seguimiento/bahias';
import type { BahiaCliente } from '@/pages/seguimiento/bahias';
import type { EquipoSeguimiento } from '@/pages/seguimiento/show';

type Props = {
    bahias: BahiaCliente[];
    /** Los equipos de los ingresos de sus bahías, del ingreso más reciente al más antiguo. */
    equipos: EquipoSeguimiento[];
};

/**
 * El seguimiento por bahía en el portal: lo mismo que la página pública del enlace por
 * correo, sin tener que pedirlo, porque el cliente ya inició sesión.
 */
export default function PortalSeguimiento({ bahias, equipos }: Props) {
    useRecorrido(RECORRIDO_SEGUIMIENTO, { pagina: true });

    return (
        <>
            <Head title="Seguimiento por bahía" />

            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-6">
                <Heading
                    title="Seguimiento por bahía"
                    description="Los equipos de los ingresos de tus bahías y en qué etapa va cada uno, del ingreso más reciente al más antiguo."
                />

                <ContenidoSeguimientoBahias bahias={bahias} equipos={equipos} />
            </div>
        </>
    );
}

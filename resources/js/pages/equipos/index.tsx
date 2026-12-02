import { Head } from '@inertiajs/react';
import {
    Boxes,
    CircleCheck,
    CircleOff,
    FileUp,
    Plus,
    ShieldCheck,
    Wrench,
    Ruler,
} from 'lucide-react';
import { useState } from 'react';
import CreateEquipoModal from '@/components/equipos/create-equipo-modal';
import EquiposTabla from '@/components/equipos/equipos-tabla';
import SubirDocumentacionModal from '@/components/equipos/subir-documentacion-modal';
import Heading from '@/components/heading';
import TarjetasEstado from '@/components/tarjetas-estado';
import type { TarjetaEstado } from '@/components/tarjetas-estado';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_EQUIPOS } from '@/lib/recorridos-laboratorio';
import { index } from '@/routes/equipos';
import type { Equipo, EquipoFormOptions } from '@/types';

type Props = {
    equipos: Equipo[];
    options: EquipoFormOptions;
};

/** Tarjeta de equipos: "Ver" deja en la tabla solo los equipos que cumplen su condición. */
type TarjetaEquipos = TarjetaEstado & { cumple: (equipo: Equipo) => boolean };

export default function EquiposIndex({ equipos, options }: Props) {
    useRecorrido(RECORRIDO_EQUIPOS, { pagina: true });
    const { can } = usePermissions();
    const [tarjetaActiva, setTarjetaActiva] = useState<string | null>(null);

    const esTipo = (equipo: Equipo, tipo: 'A' | 'B') =>
        equipo.tipo_equipo?.tipo_mantenimiento === tipo;

    const definiciones: Omit<TarjetaEquipos, 'valor' | 'filtros'>[] = [
        {
            id: 'equipos-todos',
            titulo: 'Cantidad de equipos',
            icono: Boxes,
            tono: 'sky',
            cumple: () => true,
        },
        {
            id: 'equipos-activos',
            titulo: 'Activos',
            icono: CircleCheck,
            tono: 'emerald',
            cumple: (equipo) => equipo.activo,
        },
        {
            id: 'equipos-inactivos',
            titulo: 'Inactivos',
            icono: CircleOff,
            tono: 'red',
            cumple: (equipo) => !equipo.activo,
        },
        {
            id: 'equipos-tipo-a',
            titulo: 'Tipo A',
            detalle: 'Mantenimiento y calibración',
            icono: Ruler,
            tono: 'blue',
            cumple: (equipo) => esTipo(equipo, 'A'),
        },
        {
            id: 'equipos-tipo-b',
            titulo: 'Tipo B',
            detalle: 'Solo mantenimiento',
            icono: Wrench,
            tono: 'amber',
            cumple: (equipo) => esTipo(equipo, 'B'),
        },
        {
            id: 'equipos-patron-referencia',
            titulo: 'Patrón de referencia',
            icono: ShieldCheck,
            tono: 'violet',
            cumple: (equipo) => equipo.patron_referencia,
        },
    ];
    const tarjetas: TarjetaEquipos[] = definiciones.map((tarjeta) => ({
        ...tarjeta,
        valor: equipos.filter(tarjeta.cumple).length,
        filtros: [],
    }));

    const activa = tarjetas.find((tarjeta) => tarjeta.id === tarjetaActiva);
    const equiposVisibles = activa ? equipos.filter(activa.cumple) : equipos;

    return (
        <>
            <Head title="Equipos" />

            <h1 className="sr-only">Equipos</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Equipos"
                        description="Gestiona los equipos de metrología del laboratorio"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        {can('equipos.editar') ? (
                            <SubirDocumentacionModal equipos={equipos}>
                                <Button
                                    variant="outline"
                                    data-test="equipos-subir-documentacion-button"
                                    data-tour="subir-documentacion"
                                >
                                    <FileUp /> Subir documentación
                                </Button>
                            </SubirDocumentacionModal>
                        ) : null}
                        {can('equipos.crear') ? (
                            <CreateEquipoModal options={options}>
                                <Button
                                    data-test="equipos-new-button"
                                    data-tour="nuevo"
                                >
                                    <Plus /> Nuevo equipo
                                </Button>
                            </CreateEquipoModal>
                        ) : null}
                    </div>
                </div>

                <TarjetasEstado
                    tarjetas={tarjetas}
                    activa={tarjetaActiva}
                    onVer={(tarjeta) =>
                        setTarjetaActiva(
                            tarjeta.id === 'equipos-todos' ? null : tarjeta.id,
                        )
                    }
                />

                <EquiposTabla
                    key={tarjetaActiva ?? 'equipos-todos'}
                    equipos={equiposVisibles}
                    options={options}
                    conEliminarPorLote
                />
            </div>
        </>
    );
}

EquiposIndex.layout = {
    breadcrumbs: [
        {
            title: 'Equipos',
            href: index(),
        },
    ],
};

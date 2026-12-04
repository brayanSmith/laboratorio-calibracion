import { Head } from '@inertiajs/react';
import {
    Building2,
    FileUp,
    Plus,
    Power,
    PowerOff,
    Ruler,
    ShieldCheck,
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

/** Tarjeta de equipos: deja en la tabla solo los equipos que cumplen su condición. */
type TarjetaEquipos = TarjetaEstado & { cumple: (equipo: Equipo) => boolean };

export default function EquiposIndex({ equipos, options }: Props) {
    useRecorrido(RECORRIDO_EQUIPOS, { pagina: true });
    const { can } = usePermissions();
    const [tarjetaActiva, setTarjetaActiva] = useState<string | null>(null);
    // Tipo A/B va en una sola tarjeta, como una lista con la cantidad de cada opción; las
    // casillas marcadas son las que filtran.
    const [tipos, setTipos] = useState(['A', 'B']);
    const contar = (cumple: (equipo: Equipo) => boolean) =>
        equipos.filter(cumple).length;

    const definiciones: Omit<TarjetaEquipos, 'valor' | 'filtros'>[] = [
        // Los equipos de los clientes son los que no son patrón de referencia; los del
        // laboratorio, los patrones.
        {
            id: 'equipos-clientes',
            titulo: 'Equipos clientes',
            icono: Building2,
            tono: 'sky',
            cumple: (equipo) => !equipo.patron_referencia,
        },
        {
            id: 'equipos-laboratorio',
            titulo: 'Equipos laboratorio',
            icono: ShieldCheck,
            tono: 'violet',
            cumple: (equipo) => equipo.patron_referencia,
        },
        {
            id: 'equipos-activos',
            titulo: 'Equipos activos',
            icono: Power,
            tono: 'emerald',
            cumple: (equipo) => equipo.activo,
        },
        {
            id: 'equipos-inactivos',
            titulo: 'Equipos inactivos',
            icono: PowerOff,
            tono: 'zinc',
            cumple: (equipo) => !equipo.activo,
        },
        {
            id: 'equipos-tipo',
            titulo: 'Tipo de equipo',
            icono: Ruler,
            tono: 'blue',
            cumple: (equipo) =>
                tipos.includes(equipo.tipo_equipo?.tipo_mantenimiento ?? ''),
            lista: {
                opciones: [
                    {
                        valor: 'A',
                        etiqueta: 'Tipo A',
                        descripcion: 'Tipo A: mantenimiento y calibración',
                        tono: 'blue',
                        cantidad: contar(
                            (equipo) =>
                                equipo.tipo_equipo?.tipo_mantenimiento === 'A',
                        ),
                    },
                    {
                        valor: 'B',
                        etiqueta: 'Tipo B',
                        descripcion: 'Tipo B: solo mantenimiento',
                        tono: 'amber',
                        cantidad: contar(
                            (equipo) =>
                                equipo.tipo_equipo?.tipo_mantenimiento === 'B',
                        ),
                    },
                ],
                marcadas: tipos,
                onCambiar: setTipos,
            },
        },
    ];
    const tarjetas: TarjetaEquipos[] = definiciones.map((tarjeta) => ({
        ...tarjeta,
        valor: contar(tarjeta.cumple),
        filtros: [],
    }));

    // Las casillas de Tipo filtran siempre (con todo marcado no quitan nada) y se combinan
    // con la tarjeta activa.
    const activa = tarjetas.find((tarjeta) => tarjeta.id === tarjetaActiva);
    const equiposVisibles = equipos.filter(
        (equipo) =>
            tarjetas.every(
                (tarjeta) => !tarjeta.lista || tarjeta.cumple(equipo),
            ) &&
            (!activa || activa.cumple(equipo)),
    );

    const verTarjeta = (tarjeta: TarjetaEstado) => {
        if (tarjeta.lista) {
            return;
        }

        // "Ver" en la tarjeta que ya está activa vuelve a mostrar todos los equipos.
        setTarjetaActiva((actual) =>
            actual === tarjeta.id ? null : tarjeta.id,
        );
    };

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
                    onVer={verTarjeta}
                />

                <EquiposTabla
                    key={[tarjetaActiva, ...tipos].join('-')}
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

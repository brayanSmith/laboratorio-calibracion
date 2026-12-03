import { Head } from '@inertiajs/react';
import { Boxes, FileUp, Plus, Power, Ruler, ShieldCheck } from 'lucide-react';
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
    // Activos/inactivos, tipo A/B y con/sin patrón van cada uno en una sola tarjeta, como
    // una lista con la cantidad de cada opción; las casillas marcadas son las que filtran.
    const [estados, setEstados] = useState(['ACTIVOS', 'INACTIVOS']);
    const [tipos, setTipos] = useState(['A', 'B']);
    const [patrones, setPatrones] = useState(['CON_PATRON', 'SIN_PATRON']);
    const contar = (cumple: (equipo: Equipo) => boolean) =>
        equipos.filter(cumple).length;

    const definiciones: Omit<TarjetaEquipos, 'valor' | 'filtros'>[] = [
        {
            id: 'equipos-todos',
            titulo: 'Cantidad de equipos',
            icono: Boxes,
            tono: 'sky',
            cumple: () => true,
        },
        {
            id: 'equipos-estado',
            titulo: 'Estado',
            icono: Power,
            tono: 'emerald',
            cumple: (equipo) =>
                estados.includes(equipo.activo ? 'ACTIVOS' : 'INACTIVOS'),
            lista: {
                opciones: [
                    {
                        valor: 'ACTIVOS',
                        etiqueta: 'Activos',
                        tono: 'emerald',
                        cantidad: contar((equipo) => equipo.activo),
                    },
                    {
                        valor: 'INACTIVOS',
                        etiqueta: 'Inactivos',
                        tono: 'red',
                        cantidad: contar((equipo) => !equipo.activo),
                    },
                ],
                marcadas: estados,
                onCambiar: setEstados,
            },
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
                        etiqueta: 'Tipo A · Mant. y calibración',
                        tono: 'blue',
                        cantidad: contar(
                            (equipo) =>
                                equipo.tipo_equipo?.tipo_mantenimiento === 'A',
                        ),
                    },
                    {
                        valor: 'B',
                        etiqueta: 'Tipo B · Solo mantenimiento',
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
        {
            id: 'equipos-patron-referencia',
            titulo: 'Patrón de referencia',
            icono: ShieldCheck,
            tono: 'violet',
            cumple: (equipo) =>
                patrones.includes(
                    equipo.patron_referencia ? 'CON_PATRON' : 'SIN_PATRON',
                ),
            lista: {
                opciones: [
                    {
                        valor: 'CON_PATRON',
                        etiqueta: 'Con patrón',
                        tono: 'violet',
                        cantidad: contar((equipo) => equipo.patron_referencia),
                    },
                    {
                        valor: 'SIN_PATRON',
                        etiqueta: 'Sin patrón',
                        tono: 'amber',
                        cantidad: contar((equipo) => !equipo.patron_referencia),
                    },
                ],
                marcadas: patrones,
                onCambiar: setPatrones,
            },
        },
    ];
    const tarjetas: TarjetaEquipos[] = definiciones.map((tarjeta) => ({
        ...tarjeta,
        valor: contar(tarjeta.cumple),
        filtros: [],
    }));

    // Las casillas de Estado, Tipo y Patrón filtran siempre y se combinan entre sí
    // (con todo marcado no quitan nada).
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

        // "Cantidad de equipos" vuelve a mostrar todo, también las casillas.
        if (tarjeta.id === 'equipos-todos') {
            setEstados(['ACTIVOS', 'INACTIVOS']);
            setTipos(['A', 'B']);
            setPatrones(['CON_PATRON', 'SIN_PATRON']);
            setTarjetaActiva(null);

            return;
        }

        setTarjetaActiva(tarjeta.id);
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
                    key={[tarjetaActiva, ...estados, ...tipos, ...patrones].join(
                        '-',
                    )}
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

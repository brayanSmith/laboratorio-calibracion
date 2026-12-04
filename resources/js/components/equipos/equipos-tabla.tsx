import {
    Building2,
    CalendarClock,
    Cpu,
    Eye,
    History,
    MapPin,
    Pencil,
    Power,
    Ruler,
    Trash2,
    TriangleAlert,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import CambiarEstadoEquipoModal from '@/components/equipos/cambiar-estado-equipo-modal';
import DeleteEquipoModal from '@/components/equipos/delete-equipo-modal';
import EditEquipoModal from '@/components/equipos/edit-equipo-modal';
import { estadosVencimiento } from '@/components/equipos/equipo-programacion-fields';
import HistorialEquipoModal from '@/components/equipos/historial-equipo-modal';
import ViewEquipoModal from '@/components/equipos/view-equipo-modal';
import { Badge } from '@/components/ui/badge';
import { usePermissions } from '@/hooks/use-permissions';
import { destroyLote } from '@/routes/equipos';
import {
    BADGE_ALCANCE_MEDICION,
    ETIQUETA_ALCANCE_MEDICION,
    estadoAlcanceMedicion,
} from '@/lib/alcance-medicion-equipo';
import {
    colorCriticidadEquipo,
    criticidadesEquipo,
    etiquetaCriticidadEquipo,
} from '@/lib/criticidad-equipo';
import {
    BADGE_VENCIMIENTO,
    vencimientoDelEquipo,
} from '@/lib/vencimiento-programacion';
import {
    BADGE_EQUIPO_ACTIVO,
    BADGE_EQUIPO_INACTIVO,
} from '@/lib/estado-final-equipo';
import type { Equipo, EquipoFormOptions } from '@/types';
import { formatearFecha } from '@/lib/fechas';
import {
    CeldaEquipo,
    CeldaUbicacion,
} from '@/components/equipos/celdas-equipo';

type Props = {
    equipos: Equipo[];
    options: EquipoFormOptions;
    /**
     * Estado de vencimiento con el que arranca filtrada la tabla (o `NINGUNO`); para
     * cambiarlo desde fuera, vuelve a montar la tabla con otra `key`.
     */
    vencimientoInicial?: string | null;
    /** Muestra las casillas para eliminar varios equipos a la vez (si el usuario tiene el permiso). */
    conEliminarPorLote?: boolean;
};

const columnHelper = createDataTableColumnHelper<Equipo>();

/** Gravedad con la que se ordena la columna de vencimiento: sin programación < al día < vencido. */
const GRAVEDAD: Record<string, number> = {
    NINGUNO: 0,
    AL_DIA: 1,
    PROXIMO_A_VENCER: 2,
    VENCIDO: 3,
};

/** Orden de la columna de criticidad: sin criticidad < baja < media < alta. */
const GRAVEDAD_CRITICIDAD: Record<string, number> = {
    NINGUNA: 0,
    BAJA: 1,
    MEDIA: 2,
    ALTA: 3,
};

/** Estado de vencimiento más urgente del equipo, o `NINGUNO` si no tiene programación pendiente. */
function estadoVencimientoDelEquipo(equipo: Equipo): string {
    return (
        vencimientoDelEquipo(equipo.equipo_programaciones)?.estado ?? 'NINGUNO'
    );
}

/** Vencimiento más urgente entre las programaciones por atender del equipo. */
function VencimientoEquipo({ equipo }: { equipo: Equipo }) {
    const vencimiento = vencimientoDelEquipo(equipo.equipo_programaciones);

    if (!vencimiento) {
        return <span className="text-muted-foreground">—</span>;
    }

    const etiqueta =
        estadosVencimiento.find((option) => option.value === vencimiento.estado)
            ?.label ?? vencimiento.estado;

    return (
        <div className="space-y-1" data-test="equipo-vencimiento">
            <Badge className={BADGE_VENCIMIENTO[vencimiento.estado]}>
                {etiqueta}
            </Badge>
            {vencimiento.fecha ? (
                <p className="text-xs text-muted-foreground">
                    Próximo servicio: {formatearFecha(vencimiento.fecha)}
                </p>
            ) : null}
        </div>
    );
}

/**
 * Tabla de equipos con búsqueda, filtros por columna, orden y paginación hechos en el
 * navegador sobre todos los equipos recibidos, sin pedir nada más al servidor.
 */
export default function EquiposTabla({
    equipos,
    options,
    vencimientoInicial = null,
    conEliminarPorLote = false,
}: Props) {
    const { can } = usePermissions();
    const puedeEliminarPorLote =
        conEliminarPorLote && can('equipos.eliminar-lote');
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [equipoDeleting, setEquipoDeleting] = useState<Equipo | null>(null);
    const [historialOpen, setHistorialOpen] = useState(false);
    const [equipoHistorial, setEquipoHistorial] = useState<Equipo | null>(null);
    const [estadoOpen, setEstadoOpen] = useState(false);
    const [equipoEstado, setEquipoEstado] = useState<Equipo | null>(null);

    const columns = useMemo(
        () =>
            columnHelper.columns([
                // Código y tipo arriba; modelo y número de serie debajo, en una sola columna
                // para no tener tantas. Se ordena por el código y su filtro busca en los cuatro.
                columnHelper.accessor(
                    (row) =>
                        [
                            row.codigo,
                            row.tipo_equipo?.nombre,
                            row.modelo,
                            row.numero_serie,
                        ]
                            .filter(Boolean)
                            .join(' · '),
                    {
                        id: 'equipo',
                        header: 'Equipo',
                        meta: { icono: Cpu },
                        cell: ({ row }) => (
                            <CeldaEquipo
                                codigo={row.original.codigo}
                                tipo={row.original.tipo_equipo?.nombre}
                                clase={
                                    row.original.tipo_equipo?.tipo_mantenimiento
                                }
                                modelo={row.original.modelo}
                                serie={row.original.numero_serie}
                            />
                        ),
                    },
                ),
                // Dónde está el equipo: el área arriba y la bahía debajo. Se ordena por el área
                // y su filtro busca en las dos.
                columnHelper.accessor(
                    (row) =>
                        [row.area?.nombre, row.bahia?.nombre]
                            .filter(Boolean)
                            .join(' · '),
                    {
                        id: 'ubicacion',
                        header: 'Área / Bahía',
                        meta: { icono: MapPin },
                        cell: ({ row }) => (
                            <CeldaUbicacion
                                area={row.original.area?.nombre}
                                bahia={row.original.bahia?.nombre}
                            />
                        ),
                    },
                ),
                // El cliente arriba y, debajo, de quién es el equipo: los patrones de
                // referencia son del laboratorio; el resto, del cliente.
                columnHelper.accessor(
                    (row) =>
                        [
                            row.cliente?.nombre,
                            row.patron_referencia ? 'Laboratorio' : 'Cliente',
                        ]
                            .filter(Boolean)
                            .join(' '),
                    {
                        id: 'cliente',
                        header: 'Propiedad',
                        meta: { icono: Building2 },
                        cell: ({ row }) => (
                            <div>
                                <span>
                                    {row.original.cliente?.nombre || '—'}
                                </span>
                                {/* Del tamaño de "Tipo A/B" (columna Equipo) y con los colores de Estado: azul si es del laboratorio, gris si es del cliente. */}
                                <span
                                    className={`mt-1 block w-fit rounded border px-1.5 text-[10px] leading-4 font-semibold whitespace-nowrap ${
                                        row.original.patron_referencia
                                            ? BADGE_EQUIPO_ACTIVO
                                            : BADGE_EQUIPO_INACTIVO
                                    }`}
                                    data-test="equipo-propiedad"
                                >
                                    {row.original.patron_referencia
                                        ? 'Laboratorio'
                                        : 'Cliente'}
                                </span>
                            </div>
                        ),
                    },
                ),
                columnHelper.accessor((row) => row.criticidad ?? 'NINGUNA', {
                    id: 'criticidad',
                    header: 'Criticidad',
                    meta: {
                        icono: TriangleAlert,
                        filterOptions: [
                            ...criticidadesEquipo,
                            { value: 'NINGUNA', label: 'Sin criticidad' },
                        ],
                    },
                    sortFn: (filaA, filaB, columnaId) =>
                        (GRAVEDAD_CRITICIDAD[
                            filaA.getValue(columnaId) as string
                        ] ?? 0) -
                        (GRAVEDAD_CRITICIDAD[
                            filaB.getValue(columnaId) as string
                        ] ?? 0),
                    cell: ({ row }) =>
                        row.original.criticidad ? (
                            <Badge
                                className={
                                    colorCriticidadEquipo[
                                        row.original.criticidad
                                    ]
                                }
                                data-test="equipo-criticidad"
                            >
                                {etiquetaCriticidadEquipo(
                                    row.original.criticidad,
                                )}
                            </Badge>
                        ) : (
                            <span className="text-muted-foreground">—</span>
                        ),
                }),
                columnHelper.accessor(estadoVencimientoDelEquipo, {
                    id: 'vencimiento',
                    header: 'Vencimiento',
                    meta: {
                        icono: CalendarClock,
                        filterOptions: [
                            ...estadosVencimiento,
                            {
                                value: 'NINGUNO',
                                label: 'Sin programación pendiente',
                            },
                        ],
                    },
                    sortFn: (filaA, filaB, columnaId) =>
                        (GRAVEDAD[filaA.getValue(columnaId) as string] ?? 0) -
                        (GRAVEDAD[filaB.getValue(columnaId) as string] ?? 0),
                    cell: ({ row }) => (
                        <VencimientoEquipo equipo={row.original} />
                    ),
                }),
                columnHelper.accessor(
                    (row) =>
                        estadoAlcanceMedicion(
                            options.alcancesMedicion,
                            row.tipo_equipo_id,
                            row.modelo,
                            row.equipo_especificacion_tecnica
                                ?.alcance_indicacion,
                        ),
                    {
                        id: 'alcance_medicion',
                        header: 'Alcance de medición',
                        meta: {
                            icono: Ruler,
                            filterOptions: Object.entries(
                                ETIQUETA_ALCANCE_MEDICION,
                            ).map(([value, label]) => ({ value, label })),
                        },
                        cell: (info) =>
                            info.getValue() === 'SIN_DATOS' ? (
                                <span className="text-xs text-muted-foreground">
                                    {ETIQUETA_ALCANCE_MEDICION.SIN_DATOS}
                                </span>
                            ) : (
                                <Badge
                                    className={
                                        BADGE_ALCANCE_MEDICION[info.getValue()]
                                    }
                                    data-test="equipo-alcance-medicion"
                                >
                                    {ETIQUETA_ALCANCE_MEDICION[info.getValue()]}
                                </Badge>
                            ),
                    },
                ),
                columnHelper.accessor('activo', {
                    header: 'Estado',
                    meta: {
                        icono: Power,
                        filterOptions: [
                            { value: 'true', label: 'Activo' },
                            { value: 'false', label: 'Inactivo' },
                        ],
                    },
                    cell: ({ row }) => (
                        <div className="max-w-56 space-y-1">
                            <Badge
                                className={
                                    row.original.activo
                                        ? BADGE_EQUIPO_ACTIVO
                                        : BADGE_EQUIPO_INACTIVO
                                }
                            >
                                {row.original.activo ? 'Activo' : 'Inactivo'}
                            </Badge>
                            {!row.original.activo &&
                            row.original.motivo_inactivo ? (
                                <p
                                    className="text-xs whitespace-normal text-muted-foreground"
                                    data-test="equipo-motivo-inactivo"
                                >
                                    {row.original.motivo_inactivo}
                                </p>
                            ) : null}
                        </div>
                    ),
                }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    enableColumnFilter: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            {can('equipos.ver') ? (
                                <ViewEquipoModal
                                    equipo={row.original}
                                    options={options}
                                >
                                    <BotonAccion
                                        icono={Eye}
                                        etiqueta="Ver equipo"
                                        data-test="equipo-view-button"
                                    />
                                </ViewEquipoModal>
                            ) : null}
                            {can('equipos.historial') ? (
                                <BotonAccion
                                    icono={History}
                                    etiqueta="Historial del equipo"
                                    data-test="equipo-historial-button"
                                    onClick={() => {
                                        setEquipoHistorial(row.original);
                                        setHistorialOpen(true);
                                    }}
                                />
                            ) : null}
                            {can('equipos.editar') ? (
                                <EditEquipoModal
                                    equipo={row.original}
                                    options={options}
                                >
                                    <BotonAccion
                                        icono={Pencil}
                                        etiqueta="Editar"
                                        data-test="equipo-edit-button"
                                    />
                                </EditEquipoModal>
                            ) : null}
                            {/* A la vista, para que no se elimine un equipo solo para sacarlo de la operación. */}
                            {can('equipos.editar') ? (
                                <BotonAccion
                                    icono={Power}
                                    etiqueta={
                                        row.original.activo
                                            ? 'Inhabilitar'
                                            : 'Habilitar'
                                    }
                                    className={
                                        row.original.activo
                                            ? '!border-transparent !bg-amber-500 !text-white hover:!bg-amber-600'
                                            : '!border-transparent !bg-slate-500 !text-white hover:!bg-slate-600'
                                    }
                                    data-test="equipo-estado-button"
                                    onClick={() => {
                                        setEquipoEstado(row.original);
                                        setEstadoOpen(true);
                                    }}
                                />
                            ) : null}
                            {can('equipos.eliminar') ? (
                                <BotonAccion
                                    icono={Trash2}
                                    etiqueta="Eliminar"
                                    data-test="equipo-delete-button"
                                    onClick={() => {
                                        setEquipoDeleting(row.original);
                                        setDeleteDialogOpen(true);
                                    }}
                                />
                            ) : null}
                        </div>
                    ),
                }),
            ]),
        [can, options],
    );

    return (
        <>
            <DataTable
                eliminarPorLote={
                    puedeEliminarPorLote
                        ? { url: destroyLote().url, nombre: 'equipos' }
                        : undefined
                }
                data={equipos}
                columns={columns}
                pageSize={15}
                rowTestId="equipo-row"
                searchPlaceholder="Buscar equipos..."
                emptyMessage="Aún no has registrado equipos."
                initialColumnFilters={
                    vencimientoInicial
                        ? [{ id: 'vencimiento', value: vencimientoInicial }]
                        : undefined
                }
            />

            <DeleteEquipoModal
                equipo={equipoDeleting}
                open={deleteDialogOpen}
                onOpenChange={setDeleteDialogOpen}
            />

            <HistorialEquipoModal
                equipo={equipoHistorial}
                open={historialOpen}
                onOpenChange={setHistorialOpen}
            />

            <CambiarEstadoEquipoModal
                equipo={equipoEstado}
                open={estadoOpen}
                onOpenChange={setEstadoOpen}
            />
        </>
    );
}

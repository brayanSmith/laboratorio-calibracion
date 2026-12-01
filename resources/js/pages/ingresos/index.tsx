import { Head } from '@inertiajs/react';
import {
    Ban,
    Boxes,
    CheckCircle2,
    ClipboardCheck,
    Clock,
    Eye,
    Pencil,
    Plus,
    Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import TarjetasEstado, {
    useFiltroPorTarjeta,
} from '@/components/tarjetas-estado';
import type { TarjetaEstado } from '@/components/tarjetas-estado';
import CreateIngresoModal from '@/components/ingresos/create-ingreso-modal';
import DeleteIngresoModal from '@/components/ingresos/delete-ingreso-modal';
import EditIngresoModal from '@/components/ingresos/edit-ingreso-modal';
import RecibirIngresoModal from '@/components/ingresos/recibir-ingreso-modal';
import VerIngresoModal from '@/components/ingresos/ver-ingreso-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { colorEstadoIngreso, estadosIngreso } from '@/lib/estados-ingreso';
import { RECORRIDO_INGRESOS } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/ingresos';
import type { Ingreso, IngresoOption, IngresoOptions } from '@/types';

type Props = IngresoOptions & {
    ingresos: Ingreso[];
};

const columnHelper = createDataTableColumnHelper<Ingreso>();

export default function IngresosIndex({
    ingresos,
    bahias,
    tecnicos,
    clientes,
    novedadesIngreso,
    programacionesPendientes,
}: Props) {
    useRecorrido(RECORRIDO_INGRESOS, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('ingresos.editar');
    const canDelete = can('ingresos.eliminar');
    const canDeleteLote = can('ingresos.eliminar-lote');
    const options: IngresoOptions = {
        bahias,
        tecnicos,
        clientes,
        novedadesIngreso,
        programacionesPendientes,
    };
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing =
        ingresos.find((ingreso) => ingreso.id === editingId) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [deleting, setDeleting] = useState<Ingreso | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [recibiendoId, setRecibiendoId] = useState<number | null>(null);
    const recibiendo =
        ingresos.find((ingreso) => ingreso.id === recibiendoId) ?? null;
    const [recibirOpen, setRecibirOpen] = useState(false);
    const [viendoId, setViendoId] = useState<number | null>(null);
    const viendo = ingresos.find((ingreso) => ingreso.id === viendoId) ?? null;
    const [verOpen, setVerOpen] = useState(false);
    const { claveTabla, filtrosIniciales, tarjetaActiva, ver } =
        useFiltroPorTarjeta();

    const contar = (estado: Ingreso['estado_ingreso']) =>
        ingresos.filter((ingreso) => ingreso.estado_ingreso === estado).length;
    const tarjetas: TarjetaEstado[] = [
        {
            id: 'ingresos-todos',
            titulo: 'Todos los ingresos',
            valor: ingresos.length,
            icono: Boxes,
            tono: 'sky',
            filtros: [],
        },
        {
            id: 'ingresos-pendientes',
            titulo: 'Pendientes',
            valor: contar('PENDIENTE'),
            icono: Clock,
            tono: 'amber',
            detalle: 'Por recibir en el laboratorio',
            filtros: [{ id: 'estado_ingreso', value: 'PENDIENTE' }],
        },
        {
            id: 'ingresos-recibidos',
            titulo: 'Recibidos',
            valor: contar('RECIBIDO'),
            icono: CheckCircle2,
            tono: 'emerald',
            filtros: [{ id: 'estado_ingreso', value: 'RECIBIDO' }],
        },
        {
            id: 'ingresos-cancelados',
            titulo: 'Cancelados',
            valor: contar('CANCELADO'),
            icono: Ban,
            tono: 'red',
            filtros: [{ id: 'estado_ingreso', value: 'CANCELADO' }],
        },
    ];

    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('codigo', {
                    header: 'Código',
                    cell: (info) => (
                        <span className="font-mono text-xs font-medium">
                            {info.getValue()}
                        </span>
                    ),
                }),
                columnHelper.accessor('desde', { header: 'Desde' }),
                columnHelper.accessor('hasta', { header: 'Hasta' }),
                columnHelper.accessor('bahia_nombre', { header: 'Bahía' }),
                columnHelper.accessor(
                    (row) => row.equipo_programaciones.length,
                    {
                        id: 'equipos',
                        header: 'Equipos',
                        cell: ({ row }) => {
                            const equipos = row.original.equipo_programaciones;
                            const recibidos = equipos.filter(
                                (equipo) => equipo.ingresado,
                            ).length;

                            return (
                                <div className="space-y-0.5">
                                    <Badge
                                        variant={
                                            equipos.length > 0
                                                ? 'default'
                                                : 'secondary'
                                        }
                                        data-test="ingreso-equipos-count"
                                    >
                                        {equipos.length}
                                    </Badge>
                                    {row.original.estado_ingreso ===
                                        'RECIBIDO' && equipos.length > 0 ? (
                                        <p className="text-xs text-muted-foreground">
                                            {recibidos} de {equipos.length}{' '}
                                            recibidos
                                        </p>
                                    ) : null}
                                </div>
                            );
                        },
                    },
                ),
                columnHelper.accessor('cliente_entrega_nombre', {
                    header: 'Cliente',
                    cell: (info) => (
                        <span className="font-medium">
                            {info.getValue() ?? (
                                <span className="text-muted-foreground">
                                    Sin asignar
                                </span>
                            )}
                        </span>
                    ),
                }),
                columnHelper.accessor('tecnico_recibe_nombre', {
                    header: 'Técnico',
                    cell: (info) =>
                        info.getValue() ?? (
                            <span className="text-muted-foreground">
                                Sin asignar
                            </span>
                        ),
                }),
                columnHelper.accessor('estado_ingreso', {
                    meta: { filterOptions: estadosIngreso },
                    header: 'Estado',
                    cell: (info) => (
                        <Badge className={colorEstadoIngreso[info.getValue()]}>
                            {estadosIngreso.find(
                                (option) => option.value === info.getValue(),
                            )?.label ?? info.getValue()}
                        </Badge>
                    ),
                }),

                columnHelper.accessor('fecha_recepcion', {
                    header: 'Fecha de recepción',
                    cell: (info) => info.getValue() ?? '—',
                }),
                columnHelper.accessor('fecha_creacion', {
                    header: 'Creado',
                }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            {/* Un ingreso recibido o cancelado ya no se recibe: solo se ve su detalle. */}
                            {row.original.estado_ingreso === 'RECIBIDO' ||
                            row.original.estado_ingreso === 'CANCELADO' ? (
                                <BotonAccion
                                    icono={Eye}
                                    etiqueta="Ver detalle"
                                    variant="outline"
                                    data-test="ingreso-ver-detalle-button"
                                    onClick={() => {
                                        setViendoId(row.original.id);
                                        setVerOpen(true);
                                    }}
                                />
                            ) : canEdit ? (
                                <BotonAccion
                                    icono={ClipboardCheck}
                                    etiqueta="Recibir"
                                    className="!border-transparent !bg-amber-500 !text-amber-950 hover:!bg-amber-600"
                                    data-test="ingreso-recibir-button"
                                    onClick={() => {
                                        setRecibiendoId(row.original.id);
                                        setRecibirOpen(true);
                                    }}
                                />
                            ) : null}
                            {canEdit ? (
                                <BotonAccion
                                    icono={Pencil}
                                    etiqueta="Editar"
                                    data-test="ingreso-edit-button"
                                    onClick={() => {
                                        setEditingId(row.original.id);
                                        setEditOpen(true);
                                    }}
                                />
                            ) : null}
                            {canDelete ? (
                                <BotonAccion
                                    icono={Trash2}
                                    etiqueta="Eliminar"
                                    data-test="ingreso-delete-button"
                                    onClick={() => {
                                        setDeleting(row.original);
                                        setDeleteOpen(true);
                                    }}
                                />
                            ) : null}
                        </div>
                    ),
                }),
            ]),
        [canEdit, canDelete],
    );

    return (
        <>
            <Head title="Ingresos" />

            <h1 className="sr-only">Ingresos</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Ingresos"
                        description="Registra la recepción de equipos de tus clientes en el laboratorio"
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        {can('ingresos.crear') ? (
                            <CreateIngresoModal options={options}>
                                <Button
                                    data-test="ingresos-new-button"
                                    data-tour="nuevo"
                                >
                                    <Plus /> Nuevo ingreso
                                </Button>
                            </CreateIngresoModal>
                        ) : null}
                    </div>
                </div>

                <TarjetasEstado
                    tarjetas={tarjetas}
                    activa={tarjetaActiva}
                    onVer={ver}
                />

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? { url: destroyLote().url, nombre: 'ingresos' }
                            : undefined
                    }
                    key={claveTabla}
                    initialColumnFilters={filtrosIniciales}
                    data={ingresos}
                    columns={columns}
                    searchPlaceholder="Buscar ingreso..."
                    emptyMessage="Aún no has registrado ingresos."
                    rowTestId="ingreso-row"
                />
            </div>

            <EditIngresoModal
                ingreso={editing}
                options={options}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <RecibirIngresoModal
                ingreso={recibiendo}
                tecnicos={tecnicos}
                clientes={clientes}
                novedadesIngreso={novedadesIngreso}
                open={recibirOpen}
                onOpenChange={setRecibirOpen}
            />
            <VerIngresoModal
                ingreso={viendo}
                novedadesIngreso={novedadesIngreso}
                puedeReenviarCorreo={canEdit}
                open={verOpen}
                onOpenChange={setVerOpen}
            />
            <DeleteIngresoModal
                ingreso={deleting}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

IngresosIndex.layout = {
    breadcrumbs: [
        {
            title: 'Ingresos',
            href: index(),
        },
    ],
};

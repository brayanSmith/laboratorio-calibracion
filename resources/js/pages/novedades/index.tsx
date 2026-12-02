import { Head } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import { categoriaNovedadLabel } from '@/components/novedades/categoria-novedad';
import CreateNovedadModal from '@/components/novedades/create-novedad-modal';
import DeleteNovedadModal from '@/components/novedades/delete-novedad-modal';
import EditNovedadModal from '@/components/novedades/edit-novedad-modal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_NOVEDADES } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/novedades';
import type { Novedad } from '@/types';

type Props = {
    novedades: Novedad[];
};

const columnHelper = createDataTableColumnHelper<Novedad>();

export default function NovedadesIndex({ novedades }: Props) {
    useRecorrido(RECORRIDO_NOVEDADES, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('novedades.editar');
    const canDelete = can('novedades.eliminar');
    const canDeleteLote = can('novedades.eliminar-lote');
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing =
        novedades.find((novedad) => novedad.id === editingId) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [deleting, setDeleting] = useState<Novedad | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('nombre', {
                    header: 'Nombre',
                    cell: (info) => (
                        <span className="font-medium">{info.getValue()}</span>
                    ),
                }),
                columnHelper.accessor('categoria', {
                    header: 'Categoría',
                    cell: (info) => (
                        <Badge variant="secondary">
                            {categoriaNovedadLabel(info.getValue())}
                        </Badge>
                    ),
                }),
                columnHelper.accessor('inactivar_equipo', {
                    header: 'Inactiva el equipo',
                    meta: {
                        filterOptions: [
                            { value: 'true', label: 'Sí' },
                            { value: 'false', label: 'No' },
                        ],
                    },
                    cell: (info) =>
                        info.getValue() ? (
                            <Badge variant="destructive">Sí</Badge>
                        ) : (
                            <span className="text-muted-foreground">No</span>
                        ),
                }),
                columnHelper.accessor('es_motivo_cancelacion', {
                    header: 'Motivo de cancelación',
                    meta: {
                        filterOptions: [
                            { value: 'true', label: 'Sí' },
                            { value: 'false', label: 'No' },
                        ],
                    },
                    cell: (info) =>
                        info.getValue() ? (
                            <Badge
                                className="bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                                data-test="badge-motivo-cancelacion"
                            >
                                Motivo cancelación
                            </Badge>
                        ) : (
                            <span className="text-muted-foreground">No</span>
                        ),
                }),
                columnHelper.accessor('usos_count', { header: 'Usos' }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            {canEdit ? (
                                <BotonAccion
                                    icono={Pencil}
                                    etiqueta="Editar"
                                    data-test="novedad-edit-button"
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
                                    data-test="novedad-delete-button"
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
            <Head title="Novedades" />

            <h1 className="sr-only">Novedades</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Novedades"
                        description="Administra las novedades que se reportan en ingresos, mantenimientos, calibraciones y salidas"
                    />

                    {can('novedades.crear') ? (
                        <CreateNovedadModal>
                            <Button
                                data-test="novedades-new-button"
                                data-tour="nuevo"
                            >
                                <Plus /> Nueva novedad
                            </Button>
                        </CreateNovedadModal>
                    ) : null}
                </div>

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? { url: destroyLote().url, nombre: 'novedades' }
                            : undefined
                    }
                    data={novedades}
                    columns={columns}
                    searchPlaceholder="Buscar novedad..."
                    emptyMessage="Aún no has registrado novedades."
                    rowTestId="novedad-row"
                />
            </div>

            <EditNovedadModal
                novedad={editing}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteNovedadModal
                novedad={deleting}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

NovedadesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Novedades',
            href: index(),
        },
    ],
};

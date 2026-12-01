import { Head } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import CreateTipoMagnitudModal from '@/components/tipos-magnitud/create-tipo-magnitud-modal';
import DeleteTipoMagnitudModal from '@/components/tipos-magnitud/delete-tipo-magnitud-modal';
import EditTipoMagnitudModal from '@/components/tipos-magnitud/edit-tipo-magnitud-modal';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_TIPOS_MAGNITUD } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/tipos-magnitud';
import type { TipoMagnitud } from '@/types';

type Props = {
    tiposMagnitud: TipoMagnitud[];
};

const columnHelper = createDataTableColumnHelper<TipoMagnitud>();

export default function TiposMagnitudIndex({ tiposMagnitud }: Props) {
    useRecorrido(RECORRIDO_TIPOS_MAGNITUD, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('tipos-magnitud.editar');
    const canDelete = can('tipos-magnitud.eliminar');
    const canDeleteLote = can('tipos-magnitud.eliminar-lote');
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing =
        tiposMagnitud.find((tipoMagnitud) => tipoMagnitud.id === editingId) ??
        null;
    const [editOpen, setEditOpen] = useState(false);
    const [deleting, setDeleting] = useState<TipoMagnitud | null>(null);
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
                columnHelper.accessor('especificaciones_count', {
                    header: 'Especificaciones técnicas',
                }),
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
                                    data-test="tipo-magnitud-edit-button"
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
                                    data-test="tipo-magnitud-delete-button"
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
            <Head title="Tipos de magnitud" />

            <h1 className="sr-only">Tipos de magnitud</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Tipos de magnitud"
                        description="Clasifica las magnitudes que miden los equipos de tu laboratorio"
                    />

                    {can('tipos-magnitud.crear') ? (
                        <CreateTipoMagnitudModal>
                            <Button
                                data-test="tipos-magnitud-new-button"
                                data-tour="nuevo"
                            >
                                <Plus /> Nuevo tipo de magnitud
                            </Button>
                        </CreateTipoMagnitudModal>
                    ) : null}
                </div>

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? {
                                  url: destroyLote().url,
                                  nombre: 'tipos de magnitud',
                              }
                            : undefined
                    }
                    data={tiposMagnitud}
                    columns={columns}
                    searchPlaceholder="Buscar tipo de magnitud..."
                    emptyMessage="Aún no has registrado tipos de magnitud."
                    rowTestId="tipo-magnitud-row"
                />
            </div>

            <EditTipoMagnitudModal
                tipoMagnitud={editing}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteTipoMagnitudModal
                tipoMagnitud={deleting}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

TiposMagnitudIndex.layout = {
    breadcrumbs: [
        {
            title: 'Tipos de magnitud',
            href: index(),
        },
    ],
};

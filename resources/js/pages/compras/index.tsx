import { Head } from '@inertiajs/react';
import { Eye, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import CreateCompraModal from '@/components/compras/create-compra-modal';
import DeleteCompraModal from '@/components/compras/delete-compra-modal';
import EditCompraModal from '@/components/compras/edit-compra-modal';
import VerCompraModal from '@/components/compras/ver-compra-modal';
import EstadoCompraBadge from '@/components/compras/estado-compra-badge';
import ListaItemsCompra from '@/components/compras/lista-items-compra';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { mostrarFecha } from '@/lib/fechas';
import { index } from '@/routes/compras';
import type { Compra, CompraItemOption, EstadoCompraOption } from '@/types';

type Props = {
    compras: Compra[];
    items: CompraItemOption[];
    estados: EstadoCompraOption[];
};

const columnHelper = createDataTableColumnHelper<Compra>();

export default function ComprasIndex({ compras, items, estados }: Props) {
    const { can } = usePermissions();
    const canEdit = can('compras.editar');
    const canDelete = can('compras.eliminar');
    const [editingCompraId, setEditingCompraId] = useState<number | null>(null);
    const editingCompra =
        compras.find((compra) => compra.id === editingCompraId) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [viewingCompraId, setViewingCompraId] = useState<number | null>(null);
    const viewingCompra =
        compras.find((compra) => compra.id === viewingCompraId) ?? null;
    const [viewOpen, setViewOpen] = useState(false);
    const [deletingCompra, setDeletingCompra] = useState<Compra | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('solped', {
                    header: 'Solped',
                    cell: ({ row }) => (
                        <div>
                            <span className="font-medium">
                                {row.original.solped}
                            </span>
                            <span className="block text-xs text-muted-foreground">
                                Liberada:{' '}
                                {mostrarFecha(
                                    row.original.fecha_liberacion_solped,
                                ) ?? '—'}
                            </span>
                        </div>
                    ),
                }),
                columnHelper.accessor((row) => row.numero_oc ?? '', {
                    id: 'numero_oc',
                    header: 'OC',
                    cell: ({ row }) => (
                        <div>
                            <span>{row.original.numero_oc ?? '—'}</span>
                            {row.original.fecha_liberacion_oc ? (
                                <span className="block text-xs text-muted-foreground">
                                    Liberada:{' '}
                                    {mostrarFecha(
                                        row.original.fecha_liberacion_oc,
                                    )}
                                </span>
                            ) : null}
                        </div>
                    ),
                }),
                columnHelper.accessor('cod_solicitante', {
                    header: 'Solicitante',
                }),
                columnHelper.accessor(
                    (row) =>
                        row.detalles
                            .map(
                                (detalle) =>
                                    `${detalle.item_codigo} ${detalle.item_nombre}`,
                            )
                            .join(' · '),
                    {
                        id: 'items',
                        header: 'Ítems',
                        enableSorting: false,
                        cell: ({ row }) => (
                            <ListaItemsCompra
                                detalles={row.original.detalles}
                            />
                        ),
                    },
                ),
                columnHelper.accessor(
                    (row) => row.fecha_estimada_entrega ?? '',
                    {
                        id: 'fecha_estimada_entrega',
                        header: 'Entrega estimada',
                        cell: ({ row }) =>
                            mostrarFecha(row.original.fecha_estimada_entrega) ??
                            '—',
                    },
                ),
                // Como la columna OC: la nota de ingreso y, debajo, la fecha de recepción.
                columnHelper.accessor(
                    (row) =>
                        [row.nota_ingreso, row.fecha_recepcion]
                            .filter(Boolean)
                            .join(' '),
                    {
                        id: 'recepcion',
                        header: 'Recepción',
                        cell: ({ row }) => (
                            <div>
                                <span>
                                    {row.original.nota_ingreso ? (
                                        <>
                                            <span className="text-muted-foreground">
                                                NI:
                                            </span>{' '}
                                            {row.original.nota_ingreso}
                                        </>
                                    ) : (
                                        '—'
                                    )}
                                </span>
                                {row.original.fecha_recepcion ? (
                                    <span className="block text-xs text-muted-foreground">
                                        Recibida:{' '}
                                        {mostrarFecha(
                                            row.original.fecha_recepcion,
                                        )}
                                    </span>
                                ) : null}
                            </div>
                        ),
                    },
                ),
                columnHelper.accessor('estado_compra', {
                    header: 'Estado',
                    meta: {
                        filterOptions: estados.map((estado) => ({
                            value: estado.value,
                            label: estado.label,
                        })),
                    },
                    cell: (info) => (
                        <EstadoCompraBadge estado={info.getValue()} />
                    ),
                }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            <BotonAccion
                                icono={Eye}
                                etiqueta="Ver"
                                data-test="compra-view-button"
                                onClick={() => {
                                    setViewingCompraId(row.original.id);
                                    setViewOpen(true);
                                }}
                            />
                            {canEdit ? (
                                <BotonAccion
                                    icono={Pencil}
                                    etiqueta="Editar"
                                    data-test="compra-edit-button"
                                    onClick={() => {
                                        setEditingCompraId(row.original.id);
                                        setEditOpen(true);
                                    }}
                                />
                            ) : null}
                            {canDelete ? (
                                <BotonAccion
                                    icono={Trash2}
                                    etiqueta="Eliminar"
                                    data-test="compra-delete-button"
                                    onClick={() => {
                                        setDeletingCompra(row.original);
                                        setDeleteOpen(true);
                                    }}
                                />
                            ) : null}
                        </div>
                    ),
                }),
            ]),
        [canEdit, canDelete, estados],
    );

    return (
        <>
            <Head title="Compras" />

            <h1 className="sr-only">Compras</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Compras"
                        description="Sigue cada compra desde la Solped hasta la entrega; lo recibido entra al stock de los ítems"
                    />

                    {can('compras.crear') ? (
                        <CreateCompraModal items={items}>
                            <Button data-test="compras-new-button">
                                <Plus /> Nueva compra
                            </Button>
                        </CreateCompraModal>
                    ) : null}
                </div>

                <DataTable
                    data={compras}
                    columns={columns}
                    searchPlaceholder="Buscar compra..."
                    emptyMessage="Aún no has registrado compras."
                    rowTestId="compra-row"
                />
            </div>

            <VerCompraModal
                compra={viewingCompra}
                open={viewOpen}
                onOpenChange={setViewOpen}
            />
            <EditCompraModal
                compra={editingCompra}
                items={items}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteCompraModal
                compra={deletingCompra}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

ComprasIndex.layout = {
    breadcrumbs: [
        {
            title: 'Compras',
            href: index(),
        },
    ],
};

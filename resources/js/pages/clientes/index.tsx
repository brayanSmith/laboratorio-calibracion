import { Head } from '@inertiajs/react';
import { KeyRound, MapPin, Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import AsignarClientesBahiasModal from '@/components/bahias/asignar-clientes-bahias-modal';
import BotonAccion from '@/components/boton-accion';
import AccesoPortalModal from '@/components/clientes/acceso-portal-modal';
import CreateClienteModal from '@/components/clientes/create-cliente-modal';
import DeleteClienteModal from '@/components/clientes/delete-cliente-modal';
import EditClienteModal from '@/components/clientes/edit-cliente-modal';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_CLIENTES } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/clientes';
import type { Bahia, Cliente } from '@/types';

type Props = {
    clientes: Cliente[];
    /** Solo si puede asignar clientes a las bahías. */
    bahias: Bahia[];
};

const columnHelper = createDataTableColumnHelper<Cliente>();

export default function ClientesIndex({ clientes, bahias }: Props) {
    useRecorrido(RECORRIDO_CLIENTES, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('clientes.editar');
    const canDelete = can('clientes.eliminar');
    const canDeleteLote = can('clientes.eliminar-lote');
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing =
        clientes.find((cliente) => cliente.id === editingId) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [deleting, setDeleting] = useState<Cliente | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [portalId, setPortalId] = useState<number | null>(null);
    const clientePortal =
        clientes.find((cliente) => cliente.id === portalId) ?? null;
    const [portalOpen, setPortalOpen] = useState(false);

    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('nombre', {
                    header: 'Nombre',
                    cell: (info) => (
                        <span className="font-medium">{info.getValue()}</span>
                    ),
                }),
                columnHelper.accessor('numero_documento', {
                    header: 'Documento',
                    cell: ({ row }) =>
                        row.original.numero_documento
                            ? `${row.original.tipo_documento ?? ''} ${row.original.numero_documento}`.trim()
                            : '—',
                }),
                columnHelper.accessor('email', { header: 'Correo' }),
                columnHelper.accessor('telefono', {
                    header: 'Teléfono',
                    cell: (info) => info.getValue() ?? '—',
                }),
                columnHelper.accessor('equipos_count', { header: 'Equipos' }),
                columnHelper.accessor((row) => row.portal.activo, {
                    id: 'portal',
                    header: 'Portal',
                    meta: {
                        filterOptions: [
                            { value: 'true', label: 'Habilitado' },
                            { value: 'false', label: 'Sin acceso' },
                        ],
                    },
                    cell: ({ row }) =>
                        row.original.portal.activo ? (
                            <Badge
                                className="!border-transparent !bg-emerald-500 !text-white"
                                title={`Usuario: ${row.original.portal.usuario}`}
                            >
                                Habilitado
                            </Badge>
                        ) : (
                            <span className="text-muted-foreground">—</span>
                        ),
                }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            {canEdit ? (
                                <BotonAccion
                                    icono={KeyRound}
                                    etiqueta="Acceso al portal"
                                    data-test="cliente-portal-button"
                                    onClick={() => {
                                        setPortalId(row.original.id);
                                        setPortalOpen(true);
                                    }}
                                />
                            ) : null}
                            {canEdit ? (
                                <BotonAccion
                                    icono={Pencil}
                                    etiqueta="Editar"
                                    data-test="cliente-edit-button"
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
                                    data-test="cliente-delete-button"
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
            <Head title="Clientes" />

            <h1 className="sr-only">Clientes</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Clientes"
                        description="Administra los clientes de tu laboratorio"
                    />

                    <div className="flex flex-wrap gap-2">
                        {can('bahias.asignar-clientes') ? (
                            <AsignarClientesBahiasModal
                                bahias={bahias}
                                clientes={clientes}
                                modoInicial="porElemento"
                            >
                                <Button
                                    variant="outline"
                                    data-test="clientes-asignar-bahias-button"
                                    data-tour="asignar-bahias"
                                >
                                    <MapPin /> Asignar bahías
                                </Button>
                            </AsignarClientesBahiasModal>
                        ) : null}
                        {can('clientes.crear') ? (
                            <CreateClienteModal>
                                <Button
                                    data-test="clientes-new-button"
                                    data-tour="nuevo"
                                >
                                    <Plus /> Nuevo cliente
                                </Button>
                            </CreateClienteModal>
                        ) : null}
                    </div>
                </div>

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? { url: destroyLote().url, nombre: 'clientes' }
                            : undefined
                    }
                    data={clientes}
                    columns={columns}
                    searchPlaceholder="Buscar cliente..."
                    emptyMessage="Aún no has registrado clientes."
                    rowTestId="cliente-row"
                />
            </div>

            <EditClienteModal
                cliente={editing}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteClienteModal
                cliente={deleting}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
            {/* Con key: cada vez que se abre arranca con los datos actuales del cliente. */}
            <AccesoPortalModal
                key={`${portalId}-${String(portalOpen)}`}
                cliente={clientePortal}
                open={portalOpen}
                onOpenChange={setPortalOpen}
            />
        </>
    );
}

ClientesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Clientes',
            href: index(),
        },
    ],
};

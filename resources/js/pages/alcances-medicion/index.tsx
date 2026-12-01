import { Head } from '@inertiajs/react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import CreateAlcanceMedicionModal from '@/components/alcances-medicion/create-alcance-medicion-modal';
import DeleteAlcanceMedicionModal from '@/components/alcances-medicion/delete-alcance-medicion-modal';
import EditAlcanceMedicionModal from '@/components/alcances-medicion/edit-alcance-medicion-modal';
import BotonAccion from '@/components/boton-accion';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_ALCANCES_MEDICION } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/alcances-medicion';
import type {
    AlcanceMedicion,
    AlcanceMedicionOpcion,
    AlcancesIndicacionPorModelo,
    AlcanceMedicionUnidadOpcion,
    EspecificacionesAlcance,
} from '@/types';

type Props = {
    alcancesMedicion: AlcanceMedicion[];
    tiposEquipo: AlcanceMedicionOpcion[];
    alcancesIndicacion: AlcancesIndicacionPorModelo;
    especificaciones: EspecificacionesAlcance;
    unidadesMedida: AlcanceMedicionUnidadOpcion[];
};

const columnHelper = createDataTableColumnHelper<AlcanceMedicion>();

export default function AlcancesMedicionIndex({
    alcancesMedicion,
    tiposEquipo,
    alcancesIndicacion,
    especificaciones,
    unidadesMedida,
}: Props) {
    useRecorrido(RECORRIDO_ALCANCES_MEDICION, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('alcances-medicion.editar');
    const canDelete = can('alcances-medicion.eliminar');
    const canDeleteLote = can('alcances-medicion.eliminar-lote');
    const [editingId, setEditingId] = useState<number | null>(null);
    const editing =
        alcancesMedicion.find((alcance) => alcance.id === editingId) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [deleting, setDeleting] = useState<AlcanceMedicion | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);

    const columns = useMemo(
        () =>
            columnHelper.columns([
                columnHelper.accessor('tipo_equipo', {
                    header: 'Tipo de equipo',
                    cell: (info) => (
                        <span className="font-medium">{info.getValue()}</span>
                    ),
                }),
                columnHelper.accessor('modelo', {
                    header: 'Modelo',
                }),
                columnHelper.accessor('alcance_indicacion', {
                    header: 'Alcance de indicación',
                }),
                columnHelper.accessor((alcance) => alcance.detalles.length, {
                    id: 'detalles',
                    header: 'Detalles',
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
                                    data-test="alcance-medicion-edit-button"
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
                                    data-test="alcance-medicion-delete-button"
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
            <Head title="Alcances de medición" />

            <h1 className="sr-only">Alcances de medición</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Alcances de medición"
                        description="Define los alcances de cada tipo de equipo y sus valores de EMP e incertidumbre"
                    />

                    {can('alcances-medicion.crear') ? (
                        <CreateAlcanceMedicionModal
                            tiposEquipo={tiposEquipo}
                            alcancesIndicacion={alcancesIndicacion}
                            especificaciones={especificaciones}
                            unidadesMedida={unidadesMedida}
                        >
                            <Button
                                data-test="alcances-medicion-new-button"
                                data-tour="nuevo"
                            >
                                <Plus /> Nuevo alcance
                            </Button>
                        </CreateAlcanceMedicionModal>
                    ) : null}
                </div>

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? {
                                  url: destroyLote().url,
                                  nombre: 'alcances de medición',
                              }
                            : undefined
                    }
                    data={alcancesMedicion}
                    columns={columns}
                    searchPlaceholder="Buscar alcance..."
                    emptyMessage="Aún no has registrado alcances de medición."
                    rowTestId="alcance-medicion-row"
                />
            </div>

            <EditAlcanceMedicionModal
                alcanceMedicion={editing}
                tiposEquipo={tiposEquipo}
                alcancesIndicacion={alcancesIndicacion}
                especificaciones={especificaciones}
                unidadesMedida={unidadesMedida}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteAlcanceMedicionModal
                alcanceMedicion={deleting}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

AlcancesMedicionIndex.layout = {
    breadcrumbs: [
        {
            title: 'Alcances de medición',
            href: index(),
        },
    ],
};

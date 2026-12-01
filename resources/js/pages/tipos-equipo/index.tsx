import { Head } from '@inertiajs/react';
import { ListChecks, Pencil, Plus, Target, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import BotonAccion from '@/components/boton-accion';
import ObjetivosMensualesModal from '@/components/dashboard/objetivos-mensuales-modal';
import DataTable, {
    createDataTableColumnHelper,
} from '@/components/data-table';
import Heading from '@/components/heading';
import ChecklistTipoEquipoModal from '@/components/tipos-equipo/checklist-tipo-equipo-modal';
import CreateTipoEquipoModal from '@/components/tipos-equipo/create-tipo-equipo-modal';
import DeleteTipoEquipoModal from '@/components/tipos-equipo/delete-tipo-equipo-modal';
import EditTipoEquipoModal from '@/components/tipos-equipo/edit-tipo-equipo-modal';
import { tipoMantenimientoShortLabel } from '@/components/tipos-equipo/tipo-mantenimiento';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { useRecorrido } from '@/hooks/use-recorrido';
import { RECORRIDO_TIPOS_EQUIPO } from '@/lib/recorridos-laboratorio';
import { destroyLote, index } from '@/routes/tipos-equipo';
import type { TipoEquipo } from '@/types';

type Props = {
    tiposEquipo: TipoEquipo[];
};

const columnHelper = createDataTableColumnHelper<TipoEquipo>();

export default function TiposEquipoIndex({ tiposEquipo }: Props) {
    useRecorrido(RECORRIDO_TIPOS_EQUIPO, { pagina: true });
    const { can } = usePermissions();
    const canEdit = can('tipos-equipo.editar');
    const canDelete = can('tipos-equipo.eliminar');
    const canDeleteLote = can('tipos-equipo.eliminar-lote');
    const canChecklist = can('tipos-equipo.checklist');
    const canObjetivos = can('dashboard.objetivos');
    const [editingTipoEquipoId, setEditingTipoEquipoId] = useState<
        number | null
    >(null);
    const editingTipoEquipo =
        tiposEquipo.find(
            (tipoEquipo) => tipoEquipo.id === editingTipoEquipoId,
        ) ?? null;
    const [editOpen, setEditOpen] = useState(false);
    const [checklistTipoEquipoId, setChecklistTipoEquipoId] = useState<
        number | null
    >(null);
    const checklistTipoEquipo =
        tiposEquipo.find(
            (tipoEquipo) => tipoEquipo.id === checklistTipoEquipoId,
        ) ?? null;
    const [checklistOpen, setChecklistOpen] = useState(false);
    // Objetivos de desempeño por mes de un tipo de equipo (los que usa el Dashboard).
    const [objetivosTipoEquipo, setObjetivosTipoEquipo] =
        useState<TipoEquipo | null>(null);
    const [deletingTipoEquipo, setDeletingTipoEquipo] =
        useState<TipoEquipo | null>(null);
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
                columnHelper.accessor('tipo_mantenimiento', {
                    meta: {
                        filterOptions: [
                            { value: 'A', label: 'A' },
                            { value: 'B', label: 'B' },
                        ],
                    },
                    header: 'Tipo de mantenimiento',
                    cell: (info) => (
                        <Badge variant="secondary">
                            {tipoMantenimientoShortLabel(info.getValue())}
                        </Badge>
                    ),
                }),
                columnHelper.accessor(
                    (tipoEquipo) => tipoEquipo.checklist.length,
                    {
                        id: 'checklist',
                        header: 'Ítems de checklist',
                    },
                ),
                columnHelper.accessor('equipos_count', { header: 'Equipos' }),
                columnHelper.display({
                    id: 'acciones',
                    header: '',
                    enableSorting: false,
                    cell: ({ row }) => (
                        <div className="flex items-center justify-end gap-2">
                            {canChecklist ? (
                                <BotonAccion
                                    icono={ListChecks}
                                    etiqueta="Agregar
                                    checklist"
                                    data-test="tipo-equipo-checklist-button"
                                    onClick={() => {
                                        setChecklistTipoEquipoId(
                                            row.original.id,
                                        );
                                        setChecklistOpen(true);
                                    }}
                                />
                            ) : null}
                            {canObjetivos ? (
                                <BotonAccion
                                    icono={Target}
                                    etiqueta="Objetivos de desempeño"
                                    data-test="tipo-equipo-objetivos-button"
                                    onClick={() =>
                                        setObjetivosTipoEquipo(row.original)
                                    }
                                />
                            ) : null}
                            {canEdit ? (
                                <BotonAccion
                                    icono={Pencil}
                                    etiqueta="Editar"
                                    data-test="tipo-equipo-edit-button"
                                    onClick={() => {
                                        setEditingTipoEquipoId(row.original.id);
                                        setEditOpen(true);
                                    }}
                                />
                            ) : null}
                            {canDelete ? (
                                <BotonAccion
                                    icono={Trash2}
                                    etiqueta="Eliminar"
                                    data-test="tipo-equipo-delete-button"
                                    onClick={() => {
                                        setDeletingTipoEquipo(row.original);
                                        setDeleteOpen(true);
                                    }}
                                />
                            ) : null}
                        </div>
                    ),
                }),
            ]),
        [canEdit, canDelete, canChecklist, canObjetivos],
    );

    return (
        <>
            <Head title="Tipos de equipo" />

            <h1 className="sr-only">Tipos de equipo</h1>

            <div className="flex flex-col space-y-6 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <Heading
                        variant="small"
                        title="Tipos de equipo"
                        description="Clasifica los equipos de tu laboratorio por tipo"
                    />

                    {can('tipos-equipo.crear') ? (
                        <CreateTipoEquipoModal>
                            <Button
                                data-test="tipos-equipo-new-button"
                                data-tour="nuevo"
                            >
                                <Plus /> Nuevo tipo de equipo
                            </Button>
                        </CreateTipoEquipoModal>
                    ) : null}
                </div>

                <DataTable
                    eliminarPorLote={
                        canDeleteLote
                            ? {
                                  url: destroyLote().url,
                                  nombre: 'tipos de equipo',
                              }
                            : undefined
                    }
                    data={tiposEquipo}
                    columns={columns}
                    searchPlaceholder="Buscar tipo de equipo..."
                    emptyMessage="Aún no has registrado tipos de equipo."
                    rowTestId="tipo-equipo-row"
                />
            </div>

            {objetivosTipoEquipo ? (
                <ObjetivosMensualesModal
                    modulo="DESEMPENO_TECNICOS"
                    tipoEquipo={objetivosTipoEquipo}
                    open
                    onOpenChange={(abierto) => {
                        if (!abierto) {
                            setObjetivosTipoEquipo(null);
                        }
                    }}
                />
            ) : null}
            <ChecklistTipoEquipoModal
                tipoEquipo={checklistTipoEquipo}
                open={checklistOpen}
                onOpenChange={setChecklistOpen}
            />
            <EditTipoEquipoModal
                tipoEquipo={editingTipoEquipo}
                open={editOpen}
                onOpenChange={setEditOpen}
            />
            <DeleteTipoEquipoModal
                tipoEquipo={deletingTipoEquipo}
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
            />
        </>
    );
}

TiposEquipoIndex.layout = {
    breadcrumbs: [
        {
            title: 'Tipos de equipo',
            href: index(),
        },
    ],
};

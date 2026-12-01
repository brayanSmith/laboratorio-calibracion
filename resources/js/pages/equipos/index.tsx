import { Head } from '@inertiajs/react';
import { FileUp, Plus } from 'lucide-react';
import CreateEquipoModal from '@/components/equipos/create-equipo-modal';
import EquiposTabla from '@/components/equipos/equipos-tabla';
import SubirDocumentacionModal from '@/components/equipos/subir-documentacion-modal';
import Heading from '@/components/heading';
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

export default function EquiposIndex({ equipos, options }: Props) {
    useRecorrido(RECORRIDO_EQUIPOS, { pagina: true });
    const { can } = usePermissions();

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

                <EquiposTabla
                    equipos={equipos}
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

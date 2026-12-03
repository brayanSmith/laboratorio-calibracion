import { CircleAlert, Plus } from 'lucide-react';
import CreateAlcanceMedicionModal from '@/components/alcances-medicion/create-alcance-medicion-modal';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import type { Calibracion, CalibracionOptions } from '@/types';

type Props = {
    calibracion: Calibracion;
    unidadesMedida: CalibracionOptions['unidadesMedida'];
};

const claseAviso =
    'flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 sm:flex-row sm:items-center dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200';

/**
 * Explica por qué la calibración no tiene filas de resultados y, si es porque su equipo
 * aún no tiene alcance de medición, ofrece crearlo ahí mismo con los datos del equipo; al
 * guardarlo se crean las filas (ver CrearDetallesMedicionCalibracion::paraAlcance()).
 */
export default function CalibracionAlcanceMedicionAviso({
    calibracion,
    unidadesMedida,
}: Props) {
    const canCrearAlcance = usePermissions().can('alcances-medicion.crear');
    const alcance = calibracion.alcance_medicion;

    if (alcance === null) {
        return (
            <div className={claseAviso} data-test="calibracion-alcance-aviso">
                <p className="flex flex-1 items-center gap-2">
                    <CircleAlert className="h-4 w-4 shrink-0" />
                    El equipo no tiene alcance de indicación en su
                    especificación técnica: complétala en Equipos para poder
                    cargar los resultados.
                </p>
            </div>
        );
    }

    if (alcance.registrado) {
        return (
            <div className={claseAviso} data-test="calibracion-alcance-aviso">
                <p className="flex flex-1 items-center gap-2">
                    <CircleAlert className="h-4 w-4 shrink-0" />
                    El alcance de medición de este equipo no tiene detalles:
                    agrégalos en Alcances de medición para cargar los
                    resultados.
                </p>
            </div>
        );
    }

    const precision = alcance.precision ?? '';
    const clave = `${alcance.tipo_equipo_id}|${alcance.modelo}|${alcance.alcance_indicacion}`;

    return (
        <div className={claseAviso} data-test="calibracion-alcance-aviso">
            <p className="flex flex-1 items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0" />
                Aún no hay alcance de medición para este tipo de equipo, modelo
                y alcance de indicación ({alcance.alcance_indicacion}), así que
                no hay resultados que cargar.
            </p>

            {canCrearAlcance ? (
                <CreateAlcanceMedicionModal
                    tiposEquipo={[
                        {
                            id: alcance.tipo_equipo_id,
                            nombre: calibracion.equipo.tipo_equipo.nombre,
                        },
                    ]}
                    alcancesIndicacion={{
                        [alcance.tipo_equipo_id]: {
                            [alcance.modelo]: [alcance.alcance_indicacion],
                        },
                    }}
                    especificaciones={
                        alcance.precision && alcance.unidad_medida_id
                            ? {
                                  [clave]: {
                                      precision: alcance.precision,
                                      unidad_medida_id:
                                          alcance.unidad_medida_id,
                                  },
                              }
                            : {}
                    }
                    unidadesMedida={unidadesMedida}
                    valoresIniciales={alcance}
                    desdeEquipo={{ precision }}
                >
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="shrink-0 border-amber-300 bg-white text-amber-800 hover:bg-amber-100 hover:text-amber-900 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900"
                        data-test="calibracion-crear-alcance-medicion"
                    >
                        <Plus /> Crear alcance de medición
                    </Button>
                </CreateAlcanceMedicionModal>
            ) : null}
        </div>
    );
}

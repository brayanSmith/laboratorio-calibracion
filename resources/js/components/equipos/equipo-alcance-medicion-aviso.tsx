import { CircleAlert, CircleCheck, Plus } from 'lucide-react';
import CreateAlcanceMedicionModal from '@/components/alcances-medicion/create-alcance-medicion-modal';
import { Button } from '@/components/ui/button';
import { usePermissions } from '@/hooks/use-permissions';
import { estadoAlcanceMedicion } from '@/lib/alcance-medicion-equipo';
import type { EquipoFormOptions } from '@/types';

type Props = {
    options: EquipoFormOptions;
    tipoEquipoId: string | undefined;
    modelo: string;
    alcanceIndicacion: string;
    /** Precisión del equipo ("±0.5mm" o "±0.5%"), para los detalles del alcance. */
    precision?: string;
    unidadMedidaId?: string;
};

/**
 * Avisa, mientras se llena el formulario del equipo, si su tipo de equipo, modelo y
 * alcance de indicación ya tienen alcance de medición; si no, ofrece crearlo ahí mismo con
 * esos datos ya puestos. No muestra nada mientras falte alguno de los tres.
 */
export default function EquipoAlcanceMedicionAviso({
    options,
    tipoEquipoId,
    modelo,
    alcanceIndicacion,
    precision = '',
    unidadMedidaId,
}: Props) {
    const canCrearAlcance = usePermissions().can('alcances-medicion.crear');
    const estado = estadoAlcanceMedicion(
        options.alcancesMedicion,
        tipoEquipoId,
        modelo,
        alcanceIndicacion,
    );

    if (estado === 'SIN_DATOS' || tipoEquipoId === undefined) {
        return null;
    }

    if (estado === 'REGISTRADO') {
        return (
            <p
                className="flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
                data-test="equipo-alcance-medicion-aviso"
            >
                <CircleCheck className="h-4 w-4 shrink-0" />
                Ya hay alcance de medición registrado para este tipo de equipo,
                modelo y alcance de indicación.
            </p>
        );
    }

    const modeloLimpio = modelo.trim();
    const alcanceLimpio = alcanceIndicacion.trim();
    const clave = `${tipoEquipoId}|${modeloLimpio}|${alcanceLimpio}`;

    return (
        <div
            className="flex flex-col gap-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800 sm:flex-row sm:items-center dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200"
            data-test="equipo-alcance-medicion-aviso"
        >
            <p className="flex flex-1 items-center gap-2">
                <CircleAlert className="h-4 w-4 shrink-0" />
                Aún no hay alcance de medición para este tipo de equipo, modelo
                y alcance de indicación: queda pendiente de registrarlo en
                Alcances de medición.
            </p>

            {canCrearAlcance ? (
                <CreateAlcanceMedicionModal
                    tiposEquipo={options.tipoEquipos}
                    alcancesIndicacion={{
                        [tipoEquipoId]: { [modeloLimpio]: [alcanceLimpio] },
                    }}
                    especificaciones={
                        precision && unidadMedidaId
                            ? {
                                  [clave]: {
                                      precision,
                                      unidad_medida_id: Number(unidadMedidaId),
                                  },
                              }
                            : {}
                    }
                    unidadesMedida={options.unidadesMedida}
                    valoresIniciales={{
                        tipo_equipo_id: Number(tipoEquipoId),
                        modelo: modeloLimpio,
                        alcance_indicacion: alcanceLimpio,
                    }}
                    desdeEquipo={{ precision }}
                >
                    <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="shrink-0 border-amber-300 bg-white text-amber-800 hover:bg-amber-100 hover:text-amber-900 dark:border-amber-800 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900"
                        data-test="equipo-crear-alcance-medicion"
                    >
                        <Plus /> Crear alcance de medición
                    </Button>
                </CreateAlcanceMedicionModal>
            ) : null}
        </div>
    );
}

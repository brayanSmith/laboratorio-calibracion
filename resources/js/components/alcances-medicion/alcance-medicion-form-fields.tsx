import { useEffect, useState } from 'react';
import Combobox from '@/components/combobox';
import InputError from '@/components/input-error';
import { Label } from '@/components/ui/label';
import type {
    AlcanceMedicion,
    AlcanceMedicionOpcion,
    AlcancesIndicacionPorModelo,
    EspecificacionAlcance,
    EspecificacionesAlcance,
} from '@/types';

/** Tipo de equipo, modelo y alcance de indicación con que arranca el formulario. */
export type ValoresInicialesAlcance = Pick<
    AlcanceMedicion,
    'tipo_equipo_id' | 'modelo' | 'alcance_indicacion'
>;

type Props = {
    alcanceMedicion?: AlcanceMedicion;
    /** Para un alcance nuevo ya prellenado (p. ej. desde el formulario de un equipo). */
    valoresIniciales?: ValoresInicialesAlcance;
    tiposEquipo: AlcanceMedicionOpcion[];
    alcancesIndicacion: AlcancesIndicacionPorModelo;
    especificaciones: EspecificacionesAlcance;
    onEspecificacionChange: (
        especificacion: EspecificacionAlcance | null,
    ) => void;
    errors: Partial<Record<string, string>>;
};

export default function AlcanceMedicionFormFields({
    alcanceMedicion,
    valoresIniciales,
    tiposEquipo,
    alcancesIndicacion,
    especificaciones,
    onEspecificacionChange,
    errors,
}: Props) {
    // Lo guardado (al editar) o lo prellenado: se conserva aunque no esté en los equipos.
    const guardado = alcanceMedicion ?? valoresIniciales;
    const [tipoEquipoId, setTipoEquipoId] = useState(
        guardado ? String(guardado.tipo_equipo_id) : '',
    );
    const [modelo, setModelo] = useState(guardado?.modelo ?? '');
    const [alcanceIndicacion, setAlcanceIndicacion] = useState(
        guardado?.alcance_indicacion ?? '',
    );

    const especificacion =
        especificaciones[`${tipoEquipoId}|${modelo}|${alcanceIndicacion}`] ??
        null;

    useEffect(() => {
        onEspecificacionChange(especificacion);
    }, [especificacion, onEspecificacionChange]);

    const esGuardado =
        guardado !== undefined &&
        tipoEquipoId === String(guardado.tipo_equipo_id);
    const delTipo = alcancesIndicacion[tipoEquipoId] ?? {};
    // Al editar se conservan los valores guardados aunque ya no estén en los equipos.
    const modelos =
        esGuardado && !(guardado.modelo in delTipo)
            ? [guardado.modelo, ...Object.keys(delTipo)]
            : Object.keys(delTipo);
    const delModelo = delTipo[modelo] ?? [];
    const opciones =
        esGuardado &&
        modelo === guardado.modelo &&
        !delModelo.includes(guardado.alcance_indicacion)
            ? [guardado.alcance_indicacion, ...delModelo]
            : delModelo;

    return (
        <div className="grid gap-6 sm:grid-cols-3">
            <div className="grid gap-2">
                <Label htmlFor="tipo_equipo_id">Tipo de equipo</Label>
                <Combobox
                    id="tipo_equipo_id"
                    name="tipo_equipo_id"
                    value={tipoEquipoId}
                    onValueChange={(value) => {
                        setTipoEquipoId(value);
                        setModelo('');
                        setAlcanceIndicacion('');
                    }}
                    options={tiposEquipo.map((tipoEquipo) => ({
                        id: tipoEquipo.id,
                        label: tipoEquipo.nombre,
                    }))}
                    placeholder="Selecciona un tipo de equipo"
                    searchPlaceholder="Buscar tipo de equipo..."
                />
                <InputError message={errors.tipo_equipo_id} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="modelo">Modelo</Label>
                <Combobox
                    key={tipoEquipoId}
                    id="modelo"
                    name="modelo"
                    value={modelo}
                    onValueChange={(value) => {
                        setModelo(value);
                        setAlcanceIndicacion('');
                    }}
                    options={modelos.map((nombre) => ({
                        id: nombre,
                        label: nombre,
                    }))}
                    disabled={tipoEquipoId === ''}
                    placeholder={
                        tipoEquipoId === ''
                            ? 'Primero selecciona un tipo de equipo'
                            : modelos.length === 0
                              ? 'Este tipo de equipo no tiene modelos registrados'
                              : 'Selecciona un modelo'
                    }
                    searchPlaceholder="Buscar modelo..."
                />
                <InputError message={errors.modelo} />
            </div>

            <div className="grid gap-2">
                <Label htmlFor="alcance_indicacion">
                    Alcance de indicación
                </Label>
                <Combobox
                    key={`${tipoEquipoId}|${modelo}`}
                    id="alcance_indicacion"
                    name="alcance_indicacion"
                    value={alcanceIndicacion}
                    onValueChange={setAlcanceIndicacion}
                    options={opciones.map((alcance) => ({
                        id: alcance,
                        label: alcance,
                    }))}
                    disabled={modelo === ''}
                    placeholder={
                        modelo === ''
                            ? 'Primero selecciona un modelo'
                            : opciones.length === 0
                              ? 'Este modelo no tiene alcances registrados'
                              : 'Selecciona un alcance de indicación'
                    }
                    searchPlaceholder="Buscar alcance..."
                />
                <InputError message={errors.alcance_indicacion} />
            </div>
        </div>
    );
}

<?php

namespace App\Modules\Calibraciones\Actions;

use App\Modules\AlcancesMedicion\Models\MedicionAlcance;
use App\Modules\Calibraciones\Models\Calibracion;
use App\Modules\Calibraciones\Models\DetalleMedicionCalibracion;
use Illuminate\Database\Eloquent\Builder;

/**
 * Crea las filas de resultados (detalle_medicion_calibracion) de una calibración a partir
 * del alcance de medición de su equipo: una por cada detalle_medicion_alcance.
 */
class CrearDetallesMedicionCalibracion
{
    /**
     * Crea las filas de la calibración con el alcance de medición que corresponde a su
     * equipo (tipo de equipo, modelo y alcance de indicación). No hace nada si el equipo
     * no tiene especificación técnica o aún no hay alcance registrado para él.
     */
    public function handle(Calibracion $calibracion): void
    {
        $equipo = $calibracion->ordenTrabajo->equipoProgramacion->equipo;
        $especificacionTecnica = $equipo->equipoEspecificacionTecnica;

        if (! $especificacionTecnica) {
            return;
        }

        $medicionAlcance = MedicionAlcance::query()
            ->where('tenant_id', $calibracion->tenant_id)
            ->where('tipo_equipo_id', $equipo->tipo_equipo_id)
            ->where('modelo', $equipo->modelo)
            ->where('alcance_indicacion', $especificacionTecnica->alcance_indicacion)
            ->with('detalleMedicionAlcance')
            ->first();

        if ($medicionAlcance) {
            $this->crear($calibracion, $medicionAlcance);
        }
    }

    /**
     * Tras registrar un alcance de medición, llena las calibraciones sin terminar que aún no
     * tienen filas de resultados y cuyo equipo es de ese tipo, modelo y alcance de indicación
     * (las que se agendaron cuando todavía no existía el alcance).
     */
    public function paraAlcance(MedicionAlcance $medicionAlcance): void
    {
        $medicionAlcance->loadMissing('detalleMedicionAlcance');

        if ($medicionAlcance->detalleMedicionAlcance->isEmpty()) {
            return;
        }

        Calibracion::query()
            ->where('tenant_id', $medicionAlcance->tenant_id)
            ->whereIn('estado_calibracion', ['PENDIENTE', 'EN_PROCESO'])
            ->whereDoesntHave('detalleMedicionCalibracion')
            ->whereHas('ordenTrabajo.equipoProgramacion.equipo', fn (Builder $equipo) => $equipo
                ->where('tipo_equipo_id', $medicionAlcance->tipo_equipo_id)
                ->where('modelo', $medicionAlcance->modelo)
                ->whereHas('equipoEspecificacionTecnica', fn (Builder $especificacion) => $especificacion
                    ->where('alcance_indicacion', $medicionAlcance->alcance_indicacion)))
            ->get()
            ->each(fn (Calibracion $calibracion) => $this->crear($calibracion, $medicionAlcance));
    }

    private function crear(Calibracion $calibracion, MedicionAlcance $medicionAlcance): void
    {
        foreach ($medicionAlcance->detalleMedicionAlcance as $detalleAlcance) {
            $valorReferencia = $detalleAlcance->valor_referencia;

            // El alcance guarda el EMP como porcentaje (precisión "%", 5 = 5 %) o como valor
            // absoluto (precisión "±"). Con porcentaje se pasa a fracción (0.05) y
            // EMP = valor de referencia * EMP%; con valor absoluto EMP% = EMP / valor de
            // referencia. EMP% negativo = EMP% - (EMP% * 2), su opuesto;
            // EMP% positivo es a su vez el opuesto del negativo (es decir, el mismo EMP%). Son
            // datos de referencia: no dependen de la medición real, así que se calculan una
            // sola vez aquí.
            if ($detalleAlcance->emp_porcentaje !== null) {
                $empPorcentaje = (float) $detalleAlcance->emp_porcentaje / 100;
                $emp = round((float) $valorReferencia * $empPorcentaje, 2);
            } else {
                $emp = $detalleAlcance->emp;
                $empPorcentaje = (float) $valorReferencia !== 0.0 ? (float) $emp / (float) $valorReferencia : null;
            }

            $empPorcentajeNegativo = $empPorcentaje !== null ? $empPorcentaje - ($empPorcentaje * 2) : null;
            $empPorcentajePositivo = $empPorcentajeNegativo !== null ? -$empPorcentajeNegativo : null;

            DetalleMedicionCalibracion::create([
                'calibracion_id' => $calibracion->id,
                'detalle_medicion_alcance_id' => $detalleAlcance->id,
                'valor_referencia' => $valorReferencia,
                'unidad_medida_id' => $detalleAlcance->unidad_medida_id,
                'emp' => $emp,
                'incertidumbre' => $detalleAlcance->incertidumbre,
                'emp_porcentaje' => $empPorcentaje,
                'emp_porcentaje_positivo' => $empPorcentajePositivo,
                'emp_porcentaje_negativo' => $empPorcentajeNegativo,
                'tenant_id' => $calibracion->tenant_id,
            ]);
        }
    }
}

<?php

namespace App\Modules\OrdenesTrabajo\Http\Requests;

use App\Enums\TenantPermission;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class StoreOrdenTrabajoRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()->can(TenantPermission::AgendarMantenimiento->value);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        // equipos_listos llega como {id: {...}}, indexado por el id de la programación
        // (así lo arma la modal, con un input hidden por campo). Se convierte a una
        // lista con el id explícito para poder validarlo con Rule::exists.
        /** @var array<string, array<string, mixed>> $equiposPorId */
        $equiposPorId = $this->input('equipos_listos', []);

        $equipos = collect($equiposPorId)
            ->map(function (array $equipo, string $id) {
                $listo = filter_var($equipo['listo_para_mantenimiento'] ?? false, FILTER_VALIDATE_BOOLEAN);
                $tercero = filter_var($equipo['mantenimiento_asignado_tercero'] ?? false, FILTER_VALIDATE_BOOLEAN);

                return [
                    ...$equipo,
                    'id' => (int) $id,
                    'listo_para_mantenimiento' => $listo,
                    'mantenimiento_asignado_tercero' => $tercero,
                    'calibracion_asignado_tercero' => filter_var($equipo['calibracion_asignado_tercero'] ?? false, FILTER_VALIDATE_BOOLEAN),
                    // Solo exigen tecnico_id/novedad_id o empresa_tercero_id cuando el
                    // equipo realmente queda listo: un equipo sin marcar no debe bloquear
                    // el envío solo porque le falten esos campos.
                    'requiere_tecnico' => $listo && ! $tercero,
                    'requiere_tercero' => $listo && $tercero,
                ];
            })
            ->values()
            ->all();

        $this->merge(['equipos_listos' => $equipos]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $tenantId = $this->user()->tenant_id;

        return [
            'equipos_listos' => ['array'],
            'equipos_listos.*.id' => [
                'required',
                Rule::exists('equipo_programacions', 'id')
                    ->where('tenant_id', $tenantId)
                    ->where('ingresado', true)
                    // Un equipo inactivo no sigue a mantenimiento.
                    ->using(fn ($query) => $query->whereExists(fn ($equipo) => $equipo
                        ->select(DB::raw(1))
                        ->from('equipos')
                        ->whereColumn('equipos.id', 'equipo_programacions.equipo_id')
                        ->where('equipos.activo', true))),
            ],
            'equipos_listos.*.listo_para_mantenimiento' => ['boolean'],
            // Solo quien tiene el permiso de mantenimientos de terceros puede asignarlos a un tercero.
            'equipos_listos.*.mantenimiento_asignado_tercero' => [
                'boolean',
                Rule::when(! $this->user()->can(TenantPermission::MantenimientosTerceros->value), 'declined'),
            ],
            // La calibración solo se asigna a tercero desde aquí junto con el mantenimiento: el
            // mismo laboratorio entrega ambos certificados y, al finalizar el mantenimiento, el
            // equipo pasa directo a su calibración de tercero (ver ServicioTerceroController::finalizar()).
            'equipos_listos.*.calibracion_asignado_tercero' => [
                'boolean',
                'declined_if:equipos_listos.*.mantenimiento_asignado_tercero,false',
                Rule::when(! $this->user()->can(TenantPermission::CalibracionesTerceros->value), 'declined'),
            ],

            // Si queda listo y NO se asigna a un tercero, lo hace un técnico propio: exige
            // el técnico. La novedad (catálogo de Novedad, categoría MANTENIMIENTO) es
            // opcional: novedad_id es nullable, se reporta solo si surge una.
            'equipos_listos.*.tecnico_id' => [
                'nullable',
                'required_if:equipos_listos.*.requiere_tecnico,true',
                Rule::exists('users', 'id')->where('tenant_id', $tenantId),
            ],
            'equipos_listos.*.novedad_id' => [
                'nullable',
                Rule::exists('novedads', 'id')->where('tenant_id', $tenantId)->where('categoria', 'MANTENIMIENTO')->whereNull('deleted_at'),
            ],

            // Si queda listo Y asignado a un tercero, exige la empresa que lo presta.
            'equipos_listos.*.empresa_tercero_id' => [
                'nullable',
                'required_if:equipos_listos.*.requiere_tercero,true',
                Rule::exists('empresa_terceros', 'id')->where('tenant_id', $tenantId)->whereNull('deleted_at'),
            ],
            // Día para el que se programa el mantenimiento (propio o de tercero): con él se
            // calcula su plazo y si quedó vencido.
            'equipos_listos.*.fecha_programada' => ['nullable', 'date'],

            // Solped y OB del servicio de tercero, opcionales: los digita quien agenda.
            'equipos_listos.*.codigo_compra' => ['nullable', 'string', 'max:50'],
            'equipos_listos.*.codigo_despacho' => ['nullable', 'string', 'max:50'],
        ];
    }
}

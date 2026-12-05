<?php

namespace App\Modules\Compras\Http\Requests;

use App\Modules\Compras\Models\Compra;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateCompraRequest extends StoreCompraRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return Gate::allows('update', $this->compra());
    }

    /**
     * Get the validation rules that apply to the request: las de crear, más lo que se
     * registra a medida que avanza la compra (OC, nota de ingreso, fecha de recepción y lo
     * recibido de cada ítem) y el id de los ítems que ya existían (deben ser de esta
     * compra). Cada paso exige el anterior: la OC, la Solped liberada; la nota de ingreso,
     * la OC liberada; y la recepción (de la compra o de un ítem), la nota de ingreso.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $sinOc = blank($this->input('numero_oc'));
        $sinOcLiberada = $sinOc || blank($this->input('fecha_liberacion_oc'));
        $sinNotaIngreso = $sinOcLiberada || blank($this->input('nota_ingreso'));

        return [
            ...parent::rules(),
            'numero_oc' => ['nullable', 'string', 'max:50', Rule::prohibitedIf(blank($this->input('fecha_liberacion_solped')))],
            'fecha_liberacion_oc' => ['nullable', 'date', 'before_or_equal:today', 'after_or_equal:fecha_liberacion_solped', Rule::prohibitedIf($sinOc)],
            'nota_ingreso' => ['nullable', 'string', 'max:50', Rule::prohibitedIf($sinOcLiberada)],
            'fecha_recepcion' => ['nullable', 'date', 'before_or_equal:today', Rule::prohibitedIf($sinNotaIngreso)],
            // Un ítem queda recibido cuando tiene fecha de recepción, y entonces exige la
            // cantidad. Sin fecha, la cantidad (que el formulario propone igual a la
            // solicitada) se ignora (ver GuardarCompra).
            'detalles.*.cantidad_recibida' => [
                'nullable',
                'numeric',
                'gt:0',
                'lte:detalles.*.cantidad_solicitada',
                'required_with:detalles.*.fecha_recepcion',
                Rule::prohibitedIf($sinNotaIngreso),
            ],
            // Los ítems de una Solped pueden quedar en OC distintas: la del ítem es la que
            // vale para él (el formulario le propone la de la compra).
            'detalles.*.numero_oc' => ['nullable', 'string', 'max:50', Rule::prohibitedIf($sinOc)],
            'detalles.*.fecha_liberacion_oc' => ['nullable', 'date', 'before_or_equal:today', 'after_or_equal:fecha_liberacion_solped', Rule::prohibitedIf($sinOc)],
            // Con entregas parciales cada ítem puede llegar con otra nota de ingreso: la del
            // ítem es la que vale para él (el formulario le propone la de la compra).
            'detalles.*.nota_ingreso' => [
                'nullable',
                'string',
                'max:50',
                'required_with:detalles.*.fecha_recepcion',
                Rule::prohibitedIf($sinNotaIngreso),
            ],
            'detalles.*.fecha_recepcion' => [
                'nullable',
                'date',
                'before_or_equal:today',
                Rule::prohibitedIf($sinNotaIngreso),
            ],
            'detalles.*.id' => [
                'nullable',
                'integer',
                'distinct',
                Rule::exists('detalle_compras', 'id')->where('compra_id', $this->compra()->id)->withoutTrashed(),
            ],
        ];
    }

    /**
     * Un ítem que ya se recibió está en el stock: no se puede quitar de la compra.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->hasAny(['detalles', 'detalles.*.id'])) {
                    return;
                }

                $enviados = collect($this->input('detalles', []))->pluck('id')->filter()->map(fn ($id): int => (int) $id);

                $recibidosQuitados = $this->compra()->detalles()
                    ->whereNotNull('fecha_recepcion')
                    ->whereNotIn('id', $enviados)
                    ->exists();

                if ($recibidosQuitados) {
                    $validator->errors()->add('detalles', 'No se puede quitar un ítem que ya se recibió: su entrada ya cuenta en el stock.');
                }
            },
        ];
    }

    /**
     * The compra being updated.
     */
    private function compra(): Compra
    {
        return $this->route('compra');
    }
}

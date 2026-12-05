<?php

namespace App\Modules\Compras\Http\Requests;

use App\Modules\Compras\Models\Compra;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreCompraRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return Gate::allows('create', Compra::class);
    }

    /**
     * Get the validation rules that apply to the request: al registrar la compra solo se
     * piden la Solped (y su liberación), el solicitante, la fecha estimada de entrega y los
     * ítems. La OC, la nota de ingreso y lo recibido se registran al editarla (ver
     * UpdateCompraRequest); si llegan aquí, se ignoran.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        // La fecha estimada de entrega se registra cuando la Solped ya está liberada.
        $sinSolpedLiberada = blank($this->input('fecha_liberacion_solped'));

        return [
            'solped' => ['required', 'string', 'max:50'],
            'cod_solicitante' => ['required', 'string', 'max:50'],
            'fecha_liberacion_solped' => ['nullable', 'date', 'before_or_equal:today'],
            'fecha_estimada_entrega' => ['nullable', 'date', Rule::prohibitedIf($sinSolpedLiberada)],

            'detalles' => ['required', 'array', 'min:1'],
            'detalles.*.item_id' => [
                'required',
                'integer',
                'distinct',
                Rule::exists('items', 'id')->where('tenant_id', $this->user()->tenant_id)->withoutTrashed(),
            ],
            'detalles.*.cantidad_solicitada' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'detalles.*.fecha_estimada_entrega' => ['nullable', 'date', Rule::prohibitedIf($sinSolpedLiberada)],
        ];
    }

    /**
     * Get custom attribute names for validation messages.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'solped' => 'Solped',
            'cod_solicitante' => 'código del solicitante',
            'fecha_liberacion_solped' => 'fecha de liberación de la Solped',
            'numero_oc' => 'número de OC',
            'fecha_liberacion_oc' => 'fecha de liberación de la OC',
            'nota_ingreso' => 'nota de ingreso',
            'fecha_estimada_entrega' => 'fecha estimada de entrega',
            'fecha_recepcion' => 'fecha de recepción',
            'detalles' => 'ítems',
            'detalles.*.item_id' => 'ítem',
            'detalles.*.cantidad_solicitada' => 'cantidad solicitada',
            'detalles.*.fecha_estimada_entrega' => 'fecha estimada de entrega',
            'detalles.*.cantidad_recibida' => 'cantidad recibida',
            'detalles.*.numero_oc' => 'número de OC del ítem',
            'detalles.*.fecha_liberacion_oc' => 'fecha de liberación de la OC del ítem',
            'detalles.*.nota_ingreso' => 'nota de ingreso del ítem',
            'detalles.*.fecha_recepcion' => 'fecha de recepción',
        ];
    }

    /**
     * Get the custom messages for the validation rules.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'numero_oc.prohibited' => 'Registra primero la fecha de liberación de la Solped.',
            'fecha_estimada_entrega.prohibited' => 'Registra primero la fecha de liberación de la Solped.',
            'detalles.*.fecha_estimada_entrega.prohibited' => 'Registra primero la fecha de liberación de la Solped.',
            'fecha_liberacion_oc.prohibited' => 'Registra primero el número de OC.',
            'detalles.*.numero_oc.prohibited' => 'Registra primero el número de OC de la compra.',
            'detalles.*.fecha_liberacion_oc.prohibited' => 'Registra primero el número de OC de la compra.',
            'nota_ingreso.prohibited' => 'Registra primero el número de OC y su fecha de liberación.',
            'fecha_recepcion.prohibited' => 'Registra primero la nota de ingreso.',
            'detalles.*.cantidad_recibida.prohibited' => 'Registra primero la nota de ingreso para recibir ítems.',
            'detalles.*.fecha_recepcion.prohibited' => 'Registra primero la nota de ingreso para recibir ítems.',
            'detalles.*.nota_ingreso.prohibited' => 'Registra primero la nota de ingreso de la compra.',
            'detalles.*.nota_ingreso.required_with' => 'Indica la nota de ingreso con la que llegó el ítem.',
            'detalles.*.cantidad_recibida.lte' => 'La cantidad recibida no puede ser mayor a la solicitada.',
            'detalles.*.item_id.distinct' => 'Este ítem ya está en la compra.',
        ];
    }
}

<?php

namespace App\Modules\Catalogos\Http\Requests;

use App\Enums\TipoDocumentoCliente;
use App\Modules\Catalogos\Http\Requests\Concerns\ValidaAccesoPortal;
use App\Modules\Catalogos\Models\Cliente;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateClienteRequest extends FormRequest
{
    use ValidaAccesoPortal;

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return Gate::allows('update', $this->route('cliente'));
    }

    /**
     * El formulario puede traer también el acceso al portal (ver ValidaAccesoPortal).
     */
    protected function prepareForValidation(): void
    {
        if ($this->traeAccesoPortal()) {
            $this->prepararAccesoPortal($this->input('email'));
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var Cliente $cliente */
        $cliente = $this->route('cliente');

        return [
            ...($this->traeAccesoPortal() ? $this->reglasAccesoPortal($cliente) : []),
            'nombre' => ['required', 'string', 'max:255'],
            'tipo_documento' => ['required', Rule::enum(TipoDocumentoCliente::class)],
            'numero_documento' => [
                'required',
                'string',
                'max:50',
                // Sin excluir los eliminados: el índice único de la tabla también los cuenta.
                Rule::unique('clientes', 'numero_documento')
                    ->where('tenant_id', $cliente->tenant_id)
                    ->ignore($cliente->id),
            ],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('clientes', 'email')
                    ->where('tenant_id', $cliente->tenant_id)
                    ->whereNull('deleted_at')
                    ->ignore($cliente->id),
            ],
            'telefono' => ['nullable', 'string', 'max:255'],
            'direccion' => ['nullable', 'string', 'max:255'],
        ];
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return $this->traeAccesoPortal()
            ? [fn (Validator $validator) => $this->validarAccesoPortal($validator, $this->route('cliente'))]
            : [];
    }

    /**
     * Los datos del cliente, sin los del acceso al portal.
     *
     * @return array<string, mixed>
     */
    public function datosCliente(): array
    {
        return $this->safe()->except(self::CAMPOS_ACCESO_PORTAL);
    }

    /**
     * Get custom attribute names for validation messages.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'nombre' => 'nombre',
            'tipo_documento' => 'tipo de documento',
            'numero_documento' => 'número de documento',
            'email' => 'correo electrónico',
            'telefono' => 'teléfono',
            'direccion' => 'dirección',
            ...$this->atributosAccesoPortal(),
        ];
    }

    /**
     * Get custom messages for validator errors.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return $this->mensajesAccesoPortal();
    }
}

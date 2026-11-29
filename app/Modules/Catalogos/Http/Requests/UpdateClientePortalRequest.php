<?php

namespace App\Modules\Catalogos\Http\Requests;

use App\Modules\Catalogos\Http\Requests\Concerns\ValidaAccesoPortal;
use App\Modules\Catalogos\Models\Cliente;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Validator;

class UpdateClientePortalRequest extends FormRequest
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
     * Si se habilita sin usuario, se usa el correo del cliente.
     */
    protected function prepareForValidation(): void
    {
        /** @var Cliente $cliente */
        $cliente = $this->route('cliente');

        $this->prepararAccesoPortal($cliente->email);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return $this->reglasAccesoPortal($this->route('cliente'));
    }

    /**
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [fn (Validator $validator) => $this->validarAccesoPortal($validator, $this->route('cliente'))];
    }

    /**
     * Get custom attribute names for validation messages.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return $this->atributosAccesoPortal();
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

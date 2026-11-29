<?php

namespace App\Modules\Catalogos\Http\Requests\Concerns;

use App\Modules\Catalogos\Models\Cliente;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\Validator;

/**
 * Validación del acceso de un cliente al portal (habilitado, usuario, contraseña y si se le
 * envían por correo). La usan el formulario de acceso al portal y los de crear y editar
 * cliente, que pueden traerlo en el mismo envío.
 */
trait ValidaAccesoPortal
{
    /** Campos del acceso al portal que llegan con el formulario. */
    public const CAMPOS_ACCESO_PORTAL = ['portal_activo', 'portal_usuario', 'contrasena', 'enviar_correo'];

    /**
     * Si el envío trae el acceso al portal (los formularios de cliente lo mandan siempre; sin
     * él el acceso no se toca).
     */
    protected function traeAccesoPortal(): bool
    {
        return $this->has('portal_activo');
    }

    /**
     * Normaliza el acceso: el usuario en minúsculas y sin espacios (así se escribe igual al
     * entrar); si se habilita sin usuario, se usa el correo del cliente.
     */
    protected function prepararAccesoPortal(?string $correo): void
    {
        $activo = $this->boolean('portal_activo');
        $usuario = Str::lower(trim((string) $this->input('portal_usuario')));

        if ($usuario === '' && $activo && $correo !== null) {
            $usuario = (string) preg_replace('/[^a-z0-9._@-]/', '', Str::lower(trim($correo)));
        }

        $this->merge([
            'portal_activo' => $activo,
            'enviar_correo' => $this->boolean('enviar_correo'),
            'portal_usuario' => $usuario === '' ? null : $usuario,
            'contrasena' => $this->filled('contrasena') ? (string) $this->input('contrasena') : null,
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    protected function reglasAccesoPortal(?Cliente $cliente): array
    {
        return [
            'portal_activo' => ['boolean'],
            // Único en toda la plataforma: al entrar, el usuario dice de qué laboratorio es.
            'portal_usuario' => [
                'nullable',
                'required_if:portal_activo,true',
                'string',
                'min:3',
                'max:100',
                'regex:/^[a-z0-9._@-]+$/',
                Rule::unique('clientes', 'portal_usuario')->ignore($cliente?->id),
            ],
            'contrasena' => ['nullable', 'string', Password::min(8)],
            'enviar_correo' => ['boolean'],
        ];
    }

    /**
     * Para habilitar el acceso el cliente debe tener contraseña (la guardada o una nueva), y
     * para enviarla por correo hay que escribir una nueva (la guardada no se puede leer).
     */
    protected function validarAccesoPortal(Validator $validator, ?Cliente $cliente): void
    {
        $nueva = $this->input('contrasena');

        if ($this->boolean('portal_activo') && $nueva === null && $cliente?->portal_password === null) {
            $validator->errors()->add('contrasena', __('Asigna una contraseña para habilitar el acceso.'));
        }

        if ($this->boolean('enviar_correo') && $nueva === null) {
            $validator->errors()->add('contrasena', __('Escribe o genera una contraseña nueva para enviarla por correo.'));
        }
    }

    /**
     * Los datos del acceso al portal ya validados, o null si el envío no lo trae.
     *
     * @return array{portal_activo: bool, portal_usuario: string|null, contrasena: string|null, enviar_correo: bool}|null
     */
    public function accesoPortal(): ?array
    {
        if (! $this->traeAccesoPortal()) {
            return null;
        }

        /** @var array{portal_activo: bool, portal_usuario: string|null, contrasena: string|null, enviar_correo: bool} */
        return $this->safe()->only(self::CAMPOS_ACCESO_PORTAL);
    }

    /**
     * @return array<string, string>
     */
    protected function atributosAccesoPortal(): array
    {
        return [
            'portal_usuario' => 'usuario del portal',
            'contrasena' => 'contraseña',
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function mensajesAccesoPortal(): array
    {
        return [
            'portal_usuario.required_if' => 'Escribe el usuario para habilitar el acceso.',
            'portal_usuario.regex' => 'El usuario solo puede tener letras, números y . _ - @ (sin espacios).',
            'portal_usuario.unique' => 'Ese usuario ya lo tiene otro cliente.',
        ];
    }
}

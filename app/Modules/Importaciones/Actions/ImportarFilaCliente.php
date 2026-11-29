<?php

namespace App\Modules\Importaciones\Actions;

use App\Enums\TipoDocumentoCliente;
use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Portal\Http\Controllers\PortalAuthController;
use App\Modules\Portal\Mail\AccesoPortalCliente;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Throwable;

/**
 * Crea un cliente a partir de una fila del CSV o, si se eligió reemplazar los existentes,
 * actualiza el que tiene ese documento. La fila también puede darle (o quitarle) el acceso
 * al portal de clientes, para habilitar a muchos de una vez; cuando se le asigna una
 * contraseña, se le envía por correo con su usuario.
 */
class ImportarFilaCliente extends ImportadorFila
{
    /** Datos del cliente que, al reemplazar, conservan el valor guardado si la fila los trae vacíos. */
    private const CAMPOS_DEL_CLIENTE = ['nombre', 'tipo_documento', 'email', 'telefono', 'direccion'];

    public static function campos(): array
    {
        return [
            // No se exige relacionar la columna: al reemplazar clientes puede venir solo lo que cambia.
            self::campo('nombre', 'Nombre', false, 'Obligatorio en los clientes nuevos. Al reemplazar, si viene vacío se conserva el actual.'),
            self::campo('tipo_documento', 'Tipo de documento', false, 'DNI, SAP (código SAP) o CE (carnet de extranjería). Por defecto: SAP.'),
            self::campo('numero_documento', 'Número de documento', true, 'Único: si ya existe un cliente con este documento, antes de importar eliges si reemplazarlo u omitirlo.'),
            self::campo('email', 'Correo electrónico', false, 'Obligatorio en los clientes nuevos y único entre los clientes. Ahí le llegan sus datos del portal.'),
            self::campo('telefono', 'Teléfono'),
            self::campo('direccion', 'Dirección'),
            self::campo('acceso_portal', 'Acceso al portal', false, 'Sí lo habilita y No lo quita. Vacío: los clientes nuevos quedan sin acceso y los existentes como estaban.'),
            self::campo('portal_usuario', 'Usuario del portal', false, 'Letras, números y . _ - @. Si se deja vacío al habilitar, se usa el que ya tenía o su correo.'),
            self::campo('portal_contrasena', 'Contraseña del portal', false, 'Mínimo 8 caracteres. Mejor déjala vacía: al habilitar a un cliente sin contraseña se le genera una.'),
        ];
    }

    public static function ejemplo(): array
    {
        return [
            'nombre' => 'Cliente de ejemplo',
            'tipo_documento' => 'SAP',
            'numero_documento' => '900123456',
            'email' => 'cliente@ejemplo.com',
            'telefono' => '601 555 1234',
            'direccion' => 'Fila de ejemplo: bórrala antes de importar',
            'acceso_portal' => 'No',
            'portal_usuario' => '',
            'portal_contrasena' => '',
        ];
    }

    public static function nota(): ?string
    {
        return 'Con "Acceso al portal" en Sí, el cliente queda habilitado en el portal de clientes y, si se le asigna una contraseña (escrita o generada), le llega por correo con su usuario. Para habilitar clientes que ya existen, elige "Reemplazar existentes" al importar.';
    }

    public static function campoExistente(): ?string
    {
        return 'numero_documento';
    }

    public function existentes(array $valores): array
    {
        $documentos = array_values(array_unique(array_filter(array_map(trim(...), $valores), fn (string $documento): bool => $documento !== '')));

        return collect($documentos)
            ->chunk(500)
            ->flatMap(fn ($tanda) => Cliente::query()
                ->where('tenant_id', $this->tenantId)
                ->whereIn('numero_documento', $tanda->all())
                ->pluck('numero_documento'))
            ->values()
            ->all();
    }

    public function importar(array $valores): Cliente
    {
        $datos = $this->limpiar($valores);

        $existente = $this->reemplazarExistentes && $datos['numero_documento'] !== null
            ? Cliente::query()->where('tenant_id', $this->tenantId)->where('numero_documento', $datos['numero_documento'])->first()
            : null;

        // Al reemplazar solo cambia lo que trae la fila: lo vacío (o sin columna) conserva el dato guardado.
        if ($existente !== null) {
            foreach (self::CAMPOS_DEL_CLIENTE as $campo) {
                $datos[$campo] ??= $existente->getRawOriginal($campo);
            }
        }

        $datos['tipo_documento'] = $this->tipoDocumento($datos['tipo_documento']);
        $datos['acceso_portal'] = $datos['acceso_portal'] === null ? null : $this->booleano($datos['acceso_portal']);
        $datos['portal_usuario'] = $this->usuarioPortal($datos, $existente);

        // Mismas reglas que los formularios de clientes y de acceso al portal (ver
        // StoreClienteRequest y UpdateClientePortalRequest).
        $datos = $this->validar($datos, [
            'nombre' => ['required', 'string', 'max:255'],
            'tipo_documento' => ['required', Rule::enum(TipoDocumentoCliente::class)],
            'numero_documento' => [
                'required',
                'string',
                'max:50',
                // Sin excluir los eliminados: el índice único de la tabla también los cuenta.
                Rule::unique('clientes', 'numero_documento')->where('tenant_id', $this->tenantId)->ignore($existente?->id),
            ],
            'email' => [
                'required',
                'string',
                'email',
                'max:255',
                Rule::unique('clientes', 'email')->where('tenant_id', $this->tenantId)->whereNull('deleted_at')->ignore($existente?->id),
            ],
            'telefono' => ['nullable', 'string', 'max:255'],
            'direccion' => ['nullable', 'string', 'max:255'],
            'acceso_portal' => ['nullable', 'boolean'],
            // Único en toda la plataforma: al entrar, el usuario dice de qué laboratorio es.
            'portal_usuario' => [
                'nullable',
                Rule::requiredIf($datos['acceso_portal'] === true),
                'string',
                'min:3',
                'max:100',
                'regex:/^[a-z0-9._@-]+$/',
                Rule::unique('clientes', 'portal_usuario')->ignore($existente?->id),
            ],
            'portal_contrasena' => ['nullable', 'string', Password::min(8)],
        ], [
            'tipo_documento.enum' => 'El tipo de documento debe ser DNI, SAP o CE.',
            'numero_documento.unique' => 'Ya existe un cliente con el documento :input.',
            'email.unique' => 'Ya existe un cliente con el correo :input.',
            'acceso_portal.boolean' => 'El acceso al portal debe ser Sí o No.',
            'portal_usuario.regex' => 'El usuario del portal solo puede tener letras, números y . _ - @ (sin espacios).',
            'portal_usuario.unique' => 'El usuario del portal :input ya lo tiene otro cliente.',
        ]);

        $acceso = $datos['acceso_portal'] ?? null;
        $contrasena = $datos['portal_contrasena'] ?? null;

        // Al habilitar a un cliente que aún no tiene contraseña se le genera una.
        if ($acceso === true && $contrasena === null && $existente?->portal_password === null) {
            $contrasena = Str::password(PortalAuthController::LARGO_CONTRASENA, symbols: false);
        }

        unset($datos['acceso_portal'], $datos['portal_contrasena']);

        $datos['portal_activo'] = $acceso ?? $existente?->portal_activo ?? false;

        if ($contrasena !== null) {
            $datos['portal_password'] = $contrasena;
        }

        $existente?->update($datos);
        $cliente = $existente ?? Cliente::create([...$datos, 'tenant_id' => $this->tenantId]);

        if ($contrasena !== null && $cliente->portal_activo) {
            $this->enviarAcceso($cliente, $contrasena);
        }

        return $cliente;
    }

    /**
     * Usuario del portal de la fila, en minúsculas y sin espacios. Si viene vacío se conserva
     * el que ya tenía y, al habilitar a uno que no tiene, se usa su correo.
     *
     * @param  array<string, mixed>  $datos
     */
    private function usuarioPortal(array $datos, ?Cliente $existente): ?string
    {
        if ($datos['portal_usuario'] !== null) {
            return Str::lower($datos['portal_usuario']);
        }

        if ($existente?->portal_usuario !== null) {
            return $existente->portal_usuario;
        }

        if ($datos['acceso_portal'] === true && is_string($datos['email'])) {
            return preg_replace('/[^a-z0-9._@-]/', '', Str::lower($datos['email']));
        }

        return null;
    }

    /**
     * Le envía al cliente su usuario y su contraseña. Si el correo no sale, el cliente queda
     * igual habilitado y puede pedir una contraseña nueva con "¿Olvidaste tu contraseña?".
     */
    private function enviarAcceso(Cliente $cliente, string $contrasena): void
    {
        try {
            Mail::to($cliente->email)->send(new AccesoPortalCliente($cliente, $contrasena));
        } catch (Throwable $excepcion) {
            report($excepcion);
        }
    }

    /**
     * Acepta el código o el nombre del tipo de documento ("ce", "Carnet de extranjería");
     * vacío es código SAP. Un valor que no se reconoce se deja tal cual para que la
     * validación lo rechace.
     */
    private function tipoDocumento(?string $valor): string
    {
        if ($valor === null) {
            return TipoDocumentoCliente::CodigoSap->value;
        }

        foreach (TipoDocumentoCliente::cases() as $tipo) {
            if (in_array(self::clave($valor), [self::clave($tipo->value), self::clave($tipo->label())], true)) {
                return $tipo->value;
            }
        }

        return Str::upper($valor);
    }
}

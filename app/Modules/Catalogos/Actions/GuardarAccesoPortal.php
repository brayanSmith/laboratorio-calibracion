<?php

namespace App\Modules\Catalogos\Actions;

use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Portal\Mail\AccesoPortalCliente;
use Illuminate\Support\Facades\Mail;
use Throwable;

/**
 * Guarda el acceso del cliente al portal (habilitado, usuario y, si viene, la contraseña
 * nueva) y, si se pidió, le envía el usuario y la contraseña por correo. Lo usan el
 * formulario de acceso al portal y los de crear y editar cliente.
 */
class GuardarAccesoPortal
{
    /**
     * @param  array{portal_activo: bool, portal_usuario: string|null, contrasena: string|null, enviar_correo: bool}  $acceso
     * @return bool|null null si no se pidió enviar el correo; si se pidió, si salió
     */
    public function __invoke(Cliente $cliente, array $acceso): ?bool
    {
        $cliente->update([
            'portal_activo' => $acceso['portal_activo'],
            'portal_usuario' => $acceso['portal_usuario'],
            ...($acceso['contrasena'] !== null ? ['portal_password' => $acceso['contrasena']] : []),
        ]);

        if (! $acceso['enviar_correo'] || $acceso['contrasena'] === null) {
            return null;
        }

        try {
            Mail::to($cliente->email)->send(new AccesoPortalCliente($cliente, $acceso['contrasena']));

            return true;
        } catch (Throwable $excepcion) {
            report($excepcion);

            return false;
        }
    }

    /**
     * El aviso para el laboratorio según cómo salió el correo, sobre el mensaje del guardado.
     *
     * @return array{type: string, message: string}
     */
    public static function toast(string $mensaje, Cliente $cliente, ?bool $correoEnviado): array
    {
        return match ($correoEnviado) {
            true => ['type' => 'success', 'message' => $mensaje.' '.__('Le enviamos el usuario y la contraseña del portal a :correo.', ['correo' => $cliente->email])],
            false => ['type' => 'warning', 'message' => $mensaje.' '.__('Pero no se pudo enviar el correo: compártele la contraseña del portal por otro medio.')],
            null => ['type' => 'success', 'message' => $mensaje],
        };
    }
}

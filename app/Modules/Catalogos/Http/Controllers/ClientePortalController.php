<?php

namespace App\Modules\Catalogos\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalogos\Actions\GuardarAccesoPortal;
use App\Modules\Catalogos\Http\Requests\UpdateClientePortalRequest;
use App\Modules\Catalogos\Models\Cliente;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

/**
 * El laboratorio le da (o le quita) al cliente el acceso al portal de clientes: su usuario,
 * su contraseña y si está habilitado. Opcionalmente le envía las credenciales por correo.
 */
class ClientePortalController extends Controller
{
    /**
     * Guarda el acceso al portal del cliente.
     */
    public function update(UpdateClientePortalRequest $request, Cliente $cliente, GuardarAccesoPortal $guardarAcceso): RedirectResponse
    {
        $correoEnviado = $guardarAcceso($cliente, $request->accesoPortal());

        $mensaje = $cliente->portal_activo ? __('Acceso al portal guardado.') : __('Acceso al portal deshabilitado.');

        Inertia::flash('toast', GuardarAccesoPortal::toast($mensaje, $cliente, $correoEnviado));

        return back();
    }
}

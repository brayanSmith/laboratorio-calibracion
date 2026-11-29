<?php

namespace App\Modules\Portal\Http\Controllers;

use App\Http\Controllers\Controller;
use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Ingresos\Actions\DatosSeguimientoIngreso;
use App\Modules\Ingresos\Http\Controllers\SeguimientoBahiasController;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * El seguimiento por bahía dentro del portal: como ya inició sesión, el cliente ve los
 * equipos de los ingresos de sus bahías sin pedir el enlace por correo.
 */
class PortalSeguimientoController extends Controller
{
    public function __invoke(Request $request, DatosSeguimientoIngreso $datosSeguimiento): Response
    {
        /** @var Cliente $cliente */
        $cliente = $request->user('cliente');

        $bahias = $cliente->bahias()->with('area:id,nombre')->orderBy('nombre')->get();

        return Inertia::render('portal/seguimiento', [
            ...PortalEquipoController::marca($cliente),
            ...SeguimientoBahiasController::datosBahias(
                $bahias,
                SeguimientoBahiasController::ingresosDeBahias($bahias),
                $datosSeguimiento,
            ),
        ]);
    }
}

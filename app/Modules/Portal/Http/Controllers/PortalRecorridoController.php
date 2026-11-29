<?php

namespace App\Modules\Portal\Http\Controllers;

use App\Enums\RecorridoPortal;
use App\Http\Controllers\Controller;
use App\Modules\Catalogos\Models\Cliente;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Anota que el cliente ya vio un recorrido guiado del portal, para no volver a mostrárselo
 * solo (puede repetirlo cuando quiera con el botón de ayuda).
 */
class PortalRecorridoController extends Controller
{
    /**
     * Marca el recorrido como visto. Un valor que no es un recorrido conocido da 404.
     */
    public function __invoke(Request $request, RecorridoPortal $recorrido): JsonResponse
    {
        /** @var Cliente $cliente */
        $cliente = $request->user('cliente');

        $cliente->marcarRecorridoVisto($recorrido);

        return response()->json(['recorridos_vistos' => $cliente->recorridosVistos()]);
    }
}

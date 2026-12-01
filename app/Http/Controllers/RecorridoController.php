<?php

namespace App\Http\Controllers;

use App\Enums\RecorridoLaboratorio;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Anota que el usuario del laboratorio ya vio un recorrido guiado, para no volver a
 * mostrárselo solo (puede repetirlo cuando quiera con el botón de ayuda).
 */
class RecorridoController extends Controller
{
    /**
     * Marca el recorrido como visto. Un valor que no es un recorrido conocido da 404.
     */
    public function __invoke(Request $request, RecorridoLaboratorio $recorrido): JsonResponse
    {
        $usuario = $request->user();

        $usuario->marcarRecorridoVisto($recorrido);

        return response()->json(['recorridos_vistos' => $usuario->recorridosVistos()]);
    }
}

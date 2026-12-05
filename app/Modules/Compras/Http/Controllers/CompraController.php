<?php

namespace App\Modules\Compras\Http\Controllers;

use App\Enums\EstadoCompra;
use App\Http\Controllers\Controller;
use App\Modules\Compras\Actions\GuardarCompra;
use App\Modules\Compras\Http\Requests\StoreCompraRequest;
use App\Modules\Compras\Http\Requests\UpdateCompraRequest;
use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use App\Modules\Inventario\Models\Item;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CompraController extends Controller
{
    /**
     * Display the compras of the tenant, with their items, and the options to create one.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Compra::class);

        $tenantId = $request->user()->tenant_id;

        $compras = Compra::query()
            ->where('tenant_id', $tenantId)
            ->with('detalles.item:id,codigo,nombre')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Compra $compra): array => [
                'id' => $compra->id,
                'solped' => $compra->solped,
                'cod_solicitante' => $compra->cod_solicitante,
                'fecha_liberacion_solped' => $compra->fecha_liberacion_solped?->toDateString(),
                'numero_oc' => $compra->numero_oc,
                'fecha_liberacion_oc' => $compra->fecha_liberacion_oc?->toDateString(),
                'nota_ingreso' => $compra->nota_ingreso,
                'fecha_estimada_entrega' => $compra->fecha_estimada_entrega?->toDateString(),
                'fecha_recepcion' => $compra->fecha_recepcion?->toDateString(),
                'estado_compra' => $compra->estado_compra->value,
                'fecha' => $compra->created_at->toDateString(),
                'detalles' => $compra->detalles->map(fn (DetalleCompra $detalle): array => [
                    'id' => $detalle->id,
                    'indice' => $detalle->indice,
                    'item_id' => $detalle->item_id,
                    'item_codigo' => $detalle->item->codigo,
                    'item_nombre' => $detalle->item->nombre,
                    'cantidad_solicitada' => (float) $detalle->cantidad_solicitada,
                    'cantidad_recibida' => $detalle->cantidad_recibida === null ? null : (float) $detalle->cantidad_recibida,
                    'numero_oc' => $detalle->numero_oc,
                    'fecha_liberacion_oc' => $detalle->fecha_liberacion_oc?->toDateString(),
                    'nota_ingreso' => $detalle->nota_ingreso,
                    'fecha_estimada_entrega' => $detalle->fecha_estimada_entrega?->toDateString(),
                    'fecha_recepcion' => $detalle->fecha_recepcion?->toDateString(),
                    'estado_item' => $detalle->estado_item->value,
                ])->values(),
            ]);

        return Inertia::render('compras/index', [
            'compras' => $compras,
            'items' => Item::query()
                ->where('tenant_id', $tenantId)
                ->orderBy('nombre')
                ->get(['id', 'codigo', 'nombre']),
            'estados' => collect(EstadoCompra::cases())->map(fn (EstadoCompra $estado): array => [
                'value' => $estado->value,
                'label' => $estado->label(),
            ]),
        ]);
    }

    /**
     * Store a newly created compra with its items.
     */
    public function store(StoreCompraRequest $request, GuardarCompra $guardarCompra): RedirectResponse
    {
        $guardarCompra->handle(new Compra, $request->validated(), $request->user()->tenant_id);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Compra creada.')]);

        return to_route('compras.index');
    }

    /**
     * Update the specified compra and its items.
     */
    public function update(UpdateCompraRequest $request, Compra $compra, GuardarCompra $guardarCompra): RedirectResponse
    {
        $guardarCompra->handle($compra, $request->validated(), $compra->tenant_id);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Compra actualizada.')]);

        return to_route('compras.index');
    }

    /**
     * Remove the specified compra, as long as nothing was received yet: lo recibido ya
     * cuenta en el stock de los ítems.
     */
    public function destroy(Compra $compra): RedirectResponse
    {
        Gate::authorize('delete', $compra);

        if ($compra->tieneRecepciones()) {
            Inertia::flash('toast', ['type' => 'error', 'message' => __('No se puede eliminar una compra con ítems ya recibidos.')]);

            return back();
        }

        DB::transaction(function () use ($compra): void {
            $compra->detalles()->delete();
            $compra->delete();
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Compra eliminada.')]);

        return to_route('compras.index');
    }
}

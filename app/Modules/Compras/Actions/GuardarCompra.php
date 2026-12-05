<?php

namespace App\Modules\Compras\Actions;

use App\Enums\EstadoCompra;
use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

class GuardarCompra
{
    /**
     * Guarda la compra (nueva o existente) con sus ítems, en el orden en que llegan, y
     * recalcula el estado de cada ítem y de la compra. Lo recibido de cada ítem (entrega
     * parcial o finalizada) queda como una entrada del ítem, para que cuente en su stock;
     * si deja de estar recibido, su entrada se quita.
     *
     * @param  array{solped: string, cod_solicitante: string, fecha_liberacion_solped?: ?string, numero_oc?: ?string, fecha_liberacion_oc?: ?string, nota_ingreso?: ?string, fecha_estimada_entrega?: ?string, fecha_recepcion?: ?string, detalles: list<array{id?: ?int, item_id: int, cantidad_solicitada: numeric-string|float, fecha_estimada_entrega?: ?string, numero_oc?: ?string, fecha_liberacion_oc?: ?string, cantidad_recibida?: numeric-string|float|null, nota_ingreso?: ?string, fecha_recepcion?: ?string}>}  $datos
     */
    public function handle(Compra $compra, array $datos, int $tenantId): Compra
    {
        return DB::transaction(function () use ($compra, $datos, $tenantId): Compra {
            $compra->fill([
                'solped' => $datos['solped'],
                'cod_solicitante' => $datos['cod_solicitante'],
                'fecha_liberacion_solped' => $datos['fecha_liberacion_solped'] ?? null,
                'numero_oc' => $datos['numero_oc'] ?? null,
                'fecha_liberacion_oc' => $datos['fecha_liberacion_oc'] ?? null,
                'nota_ingreso' => $datos['nota_ingreso'] ?? null,
                'fecha_estimada_entrega' => $datos['fecha_estimada_entrega'] ?? null,
                'fecha_recepcion' => $datos['fecha_recepcion'] ?? null,
                'tenant_id' => $tenantId,
            ]);

            // El estado definitivo depende de los ítems: se guarda uno provisional y se
            // recalcula al final.
            $compra->estado_compra ??= EstadoCompra::SolpedSinLiberar;
            $compra->save();

            $detalles = $this->guardarDetalles($compra, $datos['detalles']);

            $compra->setRelation('detalles', $detalles);
            $compra->estado_compra = $compra->calcularEstado();
            $compra->save();

            return $compra;
        });
    }

    /**
     * Crea o actualiza los ítems enviados y quita los que ya no vienen (la validación
     * impide quitar uno que ya se recibió).
     *
     * @param  list<array<string, mixed>>  $filas
     * @return Collection<int, DetalleCompra>
     */
    private function guardarDetalles(Compra $compra, array $filas): Collection
    {
        $existentes = $compra->detalles()->with('entrada')->get()->keyBy('id');

        $guardados = collect($filas)->values()->map(function (array $fila, int $posicion) use ($compra, $existentes): DetalleCompra {
            $detalle = $existentes->get($fila['id'] ?? null) ?? new DetalleCompra;
            $recibido = filled($fila['fecha_recepcion'] ?? null);

            $detalle->fill([
                'compra_id' => $compra->id,
                // De 10 en 10 (10, 20, 30...), como las posiciones de una OC.
                'indice' => ($posicion + 1) * 10,
                'item_id' => $fila['item_id'],
                'cantidad_solicitada' => $fila['cantidad_solicitada'],
                'fecha_estimada_entrega' => $fila['fecha_estimada_entrega'] ?? null,
                'numero_oc' => filled($compra->numero_oc) ? ($fila['numero_oc'] ?? null) : null,
                'fecha_liberacion_oc' => filled($compra->numero_oc) ? ($fila['fecha_liberacion_oc'] ?? null) : null,
                'cantidad_recibida' => $recibido ? $fila['cantidad_recibida'] : null,
                'nota_ingreso' => $recibido ? ($fila['nota_ingreso'] ?? null) : null,
                'fecha_recepcion' => $recibido ? $fila['fecha_recepcion'] : null,
                'tenant_id' => $compra->tenant_id,
            ]);
            $detalle->estado_item = $detalle->calcularEstado($compra);
            $detalle->save();

            $this->sincronizarEntrada($detalle, $compra);

            return $detalle;
        });

        $existentes->except($guardados->pluck('id')->all())->each(function (DetalleCompra $detalle): void {
            $detalle->entrada?->delete();
            $detalle->delete();
        });

        return $guardados;
    }

    /**
     * Deja la entrada del ítem igual a lo recibido de este detalle: la crea o actualiza si
     * ya se entregó (parcial o totalmente) y la quita si no.
     */
    private function sincronizarEntrada(DetalleCompra $detalle, Compra $compra): void
    {
        if (! $detalle->estado_item->cuentaComoEntrada()) {
            $detalle->entrada()->delete();

            return;
        }

        $detalle->loadMissing('entrada');

        // La compra no registra precios: se conserva el de la entrada o, si es nueva, el
        // precio actual del ítem (se consulta: el ítem pudo cambiar en esta edición).
        $precioUnitario = (float) ($detalle->entrada?->precio_unitario ?? $detalle->item()->value('precio_unitario') ?? 0);
        $cantidad = (float) $detalle->cantidad_recibida;

        $detalle->entrada()->updateOrCreate([], [
            'item_id' => $detalle->item_id,
            'cantidad' => $cantidad,
            'precio_unitario' => $precioUnitario,
            'precio_total' => round($cantidad * $precioUnitario, 2),
            'codigo_compra' => $detalle->numero_oc ?? $compra->numero_oc,
            'recibido' => true,
            'fecha_recibido' => $detalle->fecha_recepcion,
            'observaciones' => __('Compra Solped :solped · NI :nota', [
                'solped' => $compra->solped,
                'nota' => $detalle->nota_ingreso,
            ]),
            'tenant_id' => $compra->tenant_id,
        ]);
    }
}

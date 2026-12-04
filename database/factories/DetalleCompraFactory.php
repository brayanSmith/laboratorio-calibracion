<?php

namespace Database\Factories;

use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use App\Modules\Inventario\Models\Item;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DetalleCompra>
 */
class DetalleCompraFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'compra_id' => Compra::factory(),
            'indice' => 1,
            'item_id' => fn (array $attributes) => Item::factory()->create([
                'tenant_id' => Compra::find($attributes['compra_id'])->tenant_id,
            ])->id,
            'cantidad_solicitada' => fake()->numberBetween(1, 50),
            'cantidad_recibida' => null,
            'fecha_estimada_entrega' => null,
            'fecha_recepcion' => null,
            'estado_item' => fn (array $attributes) => Compra::find($attributes['compra_id'])->estado_compra,
            'tenant_id' => fn (array $attributes) => Compra::find($attributes['compra_id'])->tenant_id,
        ];
    }
}

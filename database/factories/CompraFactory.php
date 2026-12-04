<?php

namespace Database\Factories;

use App\Enums\EstadoCompra;
use App\Models\Tenant;
use App\Modules\Compras\Models\Compra;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Compra>
 */
class CompraFactory extends Factory
{
    /**
     * Define the model's default state: a Solped recién creada, sin liberar.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'solped' => fake()->unique()->bothify('SOL-#####'),
            'fecha_liberacion_solped' => null,
            'numero_oc' => null,
            'fecha_liberacion_oc' => null,
            'nota_ingreso' => null,
            'fecha_estimada_entrega' => null,
            'fecha_recepcion' => null,
            'estado_compra' => EstadoCompra::SolpedSinLiberar,
            'cod_solicitante' => fake()->bothify('SOLIC-###'),
            'tenant_id' => Tenant::factory(),
        ];
    }

    /**
     * Indicate that the Solped was released and the OC already exists.
     */
    public function conOc(): static
    {
        return $this->state(fn () => [
            'fecha_liberacion_solped' => now()->subWeeks(2)->toDateString(),
            'numero_oc' => fake()->unique()->bothify('OC-#####'),
            'fecha_liberacion_oc' => now()->subWeek()->toDateString(),
            'estado_compra' => EstadoCompra::EntregaPendiente,
        ]);
    }
}

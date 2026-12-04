<?php

namespace App\Modules\Compras\Models;

use App\Enums\EstadoCompra;
use App\Models\Tenant;
use Database\Factories\CompraFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\UseFactory;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $solped
 * @property Carbon|null $fecha_liberacion_solped
 * @property string|null $numero_oc
 * @property Carbon|null $fecha_liberacion_oc
 * @property string|null $nota_ingreso
 * @property Carbon|null $fecha_estimada_entrega
 * @property Carbon|null $fecha_recepcion La registra quien edita la compra, después de la nota de ingreso
 * @property EstadoCompra $estado_compra Se calcula al guardar (ver calcularEstado())
 * @property string $cod_solicitante
 * @property int $tenant_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Tenant $tenant
 * @property-read Collection<int, DetalleCompra> $detalles
 */
#[Fillable([
    'solped',
    'fecha_liberacion_solped',
    'numero_oc',
    'fecha_liberacion_oc',
    'nota_ingreso',
    'fecha_estimada_entrega',
    'fecha_recepcion',
    'estado_compra',
    'cod_solicitante',
    'tenant_id',
])]
#[UseFactory(CompraFactory::class)]
class Compra extends Model
{
    /** @use HasFactory<CompraFactory> */
    use HasFactory, SoftDeletes;

    /**
     * Get the items (detalle) of this compra, in their order (indice).
     *
     * @return HasMany<DetalleCompra, $this>
     */
    public function detalles(): HasMany
    {
        return $this->hasMany(DetalleCompra::class)->orderBy('indice');
    }

    /**
     * Get the tenant this record belongs to.
     *
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * Estado de la compra según sus datos: mientras falte la liberación de la Solped o la
     * OC, el de ese paso; después, según lo recibido de sus ítems. Requiere los detalles
     * con su estado ya calculado.
     */
    public function calcularEstado(): EstadoCompra
    {
        if ($this->fecha_liberacion_solped === null) {
            return EstadoCompra::SolpedSinLiberar;
        }

        if (blank($this->numero_oc)) {
            return EstadoCompra::OcPendiente;
        }

        $estados = $this->detalles->map(fn (DetalleCompra $detalle): EstadoCompra => $detalle->estado_item);

        if ($estados->isNotEmpty() && $estados->every(fn (EstadoCompra $estado): bool => $estado === EstadoCompra::EntregaFinalizada)) {
            return EstadoCompra::EntregaFinalizada;
        }

        if ($estados->contains(fn (EstadoCompra $estado): bool => $estado->cuentaComoEntrada())) {
            return EstadoCompra::EntregaParcial;
        }

        return EstadoCompra::EntregaPendiente;
    }

    /**
     * Whether some item was already received: then it already counts in the stock.
     */
    public function tieneRecepciones(): bool
    {
        return $this->detalles()->whereNotNull('fecha_recepcion')->exists();
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'fecha_liberacion_solped' => 'date',
            'fecha_liberacion_oc' => 'date',
            'fecha_estimada_entrega' => 'date',
            'fecha_recepcion' => 'date',
            'estado_compra' => EstadoCompra::class,
        ];
    }
}

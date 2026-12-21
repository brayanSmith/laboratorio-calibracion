<?php

namespace App\Modules\Calibraciones\Models;

use App\Concerns\RestringidoAlTecnico;
use App\Enums\TenantPermission;
use App\Models\Tenant;
use App\Models\User;
use App\Models\VersionDocumento;
use App\Modules\Catalogos\Models\Area;
use App\Modules\Catalogos\Models\Novedad;
use App\Modules\Equipos\Models\Equipo;
use App\Modules\OrdenesTrabajo\Models\OrdenTrabajo;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $orden_trabajo_id
 * @property Carbon|null $fecha_programada Día para el que se agendó; lo elige quien agenda
 * @property Carbon|null $fecha_realizacion Día en que realmente se terminó; se fija sola al finalizar
 * @property Carbon $fecha_calibracion
 * @property string|null $lugar_calibracion Nombre del laboratorio propio al realizar la calibración (ver Empresa)
 * @property int|null $solicitante_id Se completa cuando se realiza la calibración
 * @property int $tecnico_id
 * @property string|null $temperatura
 * @property string|null $humedad
 * @property int|null $procedimiento_id Se completa cuando se realiza la calibración
 * @property list<int>|null $trazabilidad IDs de los equipos patrón de referencia usados (ver patronesTrazabilidad())
 * @property bool $ajustes_requeridos
 * @property string $estado_calibracion PENDIENTE por defecto
 * @property bool|null $resultado_calibracion true = Aprobado, false = No aprobado; se define al finalizar
 * @property bool $firmado
 * @property int|null $novedad_id Se completa si surge una novedad durante la calibración
 * @property string|null $pdf_certificado Ruta del certificado PDF, generado al finalizar la calibración
 * @property bool $certificado_externo El certificado es el PDF adjunto de un banco externo, no uno generado
 * @property int $tenant_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read OrdenTrabajo $ordenTrabajo
 * @property-read Area|null $solicitante
 * @property-read User $tecnico
 * @property-read ProcedimientoCalibracion|null $procedimiento
 * @property-read Novedad|null $novedad
 * @property-read Tenant $tenant
 * @property-read Collection<int, DetalleMedicionCalibracion> $detalleMedicionCalibracion
 */
#[Fillable([
    'orden_trabajo_id', 'fecha_programada', 'fecha_realizacion', 'fecha_calibracion', 'lugar_calibracion', 'solicitante_id', 'tecnico_id',
    'temperatura', 'humedad', 'procedimiento_id', 'trazabilidad', 'ajustes_requeridos', 'estado_calibracion', 'resultado_calibracion',
    'firmado', 'novedad_id', 'pdf_certificado', 'certificado_externo', 'tenant_id',
])]
class Calibracion extends Model
{
    use RestringidoAlTecnico;

    public static function permisoVerTodos(): TenantPermission
    {
        return TenantPermission::CalibracionesVerTodos;
    }

    public static function columnaTecnico(): string
    {
        return 'tecnico_id';
    }

    use SoftDeletes;

    /**
     * Same defaults as the table, so a just-created model already carries them.
     *
     * @var array<string, string>
     */
    protected $attributes = [
        'estado_calibracion' => 'PENDIENTE',
        'certificado_externo' => false,
    ];

    /**
     * Registra un seguimiento de fase CALIBRACION al crearse la calibración o cambiar
     * su estado, siempre que la orden de trabajo esté lista para calibración.
     */
    /**
     * Deja el equipo inactivo si se le reportó una novedad que lo pide, o si la calibración
     * terminó con el equipo fuera de servicio.
     */
    private function inactivarEquipoSiCorresponde(): void
    {
        $equipo = $this->ordenTrabajo?->equipoProgramacion?->equipo;

        if ($equipo === null) {
            return;
        }

        if ($this->novedad_id !== null && ($this->wasRecentlyCreated || $this->wasChanged('novedad_id'))) {
            $equipo->inactivarSiLaNovedadLoPide($this->novedad_id, 'calibración');
        }

        if ($this->estado_calibracion === 'FUERA_DE_SERVICIO' && ($this->wasRecentlyCreated || $this->wasChanged('estado_calibracion'))) {
            $equipo->inactivar('Calibración: Fuera de servicio', documento: $this);
        }
    }

    /**
     * Si la calibración ya se terminó, sea cual sea su estado final (ver fecha_realizacion).
     */
    public function terminado(): bool
    {
        return in_array($this->estado_calibracion, ['FINALIZADO', 'DEVOLVER_MANTENIMIENTO', 'FUERA_DE_SERVICIO'], true);
    }

    protected static function booted(): void
    {
        // La fecha real del servicio se fija la primera vez que termina y no vuelve a cambiar.
        static::saving(function (self $servicio): void {
            if ($servicio->fecha_realizacion === null && $servicio->terminado()) {
                $servicio->fecha_realizacion = now()->toDateString();
            }
        });

        static::saved(function (Calibracion $calibracion): void {
            $calibracion->inactivarEquipoSiCorresponde();

            if (! $calibracion->wasRecentlyCreated && ! $calibracion->wasChanged('estado_calibracion')) {
                return;
            }

            $ordenTrabajo = $calibracion->ordenTrabajo;

            if ($ordenTrabajo?->listo_para_calibracion) {
                $ordenTrabajo->equipoProgramacion->registrarSeguimiento('CALIBRACION', $calibracion->estado_calibracion);
            }
        });
    }

    /**
     * Get the orden de trabajo this calibracion belongs to.
     *
     * @return BelongsTo<OrdenTrabajo, $this>
     */
    public function ordenTrabajo(): BelongsTo
    {
        return $this->belongsTo(OrdenTrabajo::class);
    }

    /**
     * Get the area that solicited this calibracion.
     *
     * @return BelongsTo<Area, $this>
     */
    public function solicitante(): BelongsTo
    {
        return $this->belongsTo(Area::class, 'solicitante_id');
    }

    /**
     * Get the tecnico that performed this calibracion.
     *
     * @return BelongsTo<User, $this>
     */
    public function tecnico(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the procedimiento used for this calibracion.
     *
     * @return BelongsTo<ProcedimientoCalibracion, $this>
     */
    public function procedimiento(): BelongsTo
    {
        return $this->belongsTo(ProcedimientoCalibracion::class);
    }

    /**
     * Get the novedad reported during this calibracion.
     *
     * @return BelongsTo<Novedad, $this>
     */
    public function novedad(): BelongsTo
    {
        return $this->belongsTo(Novedad::class);
    }

    /**
     * Get the tenant this calibracion belongs to.
     *
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * Get the detalles de medicion of this calibracion.
     *
     * @return HasMany<DetalleMedicionCalibracion, $this>
     */
    public function detalleMedicionCalibracion(): HasMany
    {
        return $this->hasMany(DetalleMedicionCalibracion::class);
    }

    /**
     * Los equipos patrón de referencia usados en la calibración, en el orden en que se
     * eligieron. Los que ya no existan se omiten.
     *
     * @return Collection<int, Equipo>
     */
    public function patronesTrazabilidad(): Collection
    {
        $ids = array_map('intval', $this->trazabilidad ?? []);

        if ($ids === []) {
            return new Collection;
        }

        return Equipo::query()
            ->where('tenant_id', $this->tenant_id)
            ->whereKey($ids)
            ->with(['tipoEquipo', 'equipoProgramaciones'])
            ->get()
            ->sortBy(fn (Equipo $equipo) => array_search($equipo->id, $ids, true))
            ->values();
    }

    /**
     * Resumen de lo que se edita y sale en el certificado (condiciones, método, novedad y
     * los valores medidos), para saber si algo cambió al guardar.
     */
    public function huellaCertificado(): string
    {
        $actual = $this->fresh();

        // El solicitante y el lugar no cuentan: los asigna el servidor al guardar, no el usuario.
        return md5((string) json_encode([
            $actual?->only(['temperatura', 'humedad', 'procedimiento_id', 'novedad_id', 'certificado_externo']),
            array_values(array_map('intval', $actual?->trazabilidad ?? [])),
            (bool) $actual?->ajustes_requeridos,
            $this->detalleMedicionCalibracion()->orderBy('id')->pluck('valor_instrumento', 'id')->all(),
        ]));
    }

    /**
     * Los PDF emitidos, del original a la corrección más reciente.
     *
     * @return MorphMany<VersionDocumento, $this>
     */
    public function versiones(): MorphMany
    {
        return $this->morphMany(VersionDocumento::class, 'documentable')->orderBy('numero');
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'fecha_programada' => 'date',
            'fecha_realizacion' => 'date',
            'fecha_calibracion' => 'date',
            'temperatura' => 'decimal:2',
            'humedad' => 'decimal:2',
            'trazabilidad' => 'array',
            'ajustes_requeridos' => 'boolean',
            'resultado_calibracion' => 'boolean',
            'firmado' => 'boolean',
            'certificado_externo' => 'boolean',
        ];
    }
}

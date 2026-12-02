<?php

namespace App\Modules\Equipos\Models;

use App\Models\Tenant;
use App\Models\User;
use App\Models\VersionDocumento;
use App\Modules\Calibraciones\Models\Calibracion;
use App\Modules\Catalogos\Models\Area;
use App\Modules\Catalogos\Models\Bahia;
use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Catalogos\Models\Fabricante;
use App\Modules\Catalogos\Models\Novedad;
use App\Modules\Catalogos\Models\TipoEquipo;
use App\Modules\Equipos\Mail\EquipoInhabilitado;
use App\Modules\Ingresos\Models\IngresoEnvio;
use App\Modules\Mantenimientos\Models\Mantenimiento;
use App\Modules\ServiciosTerceros\Models\ServicioTercero;
use Closure;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\URL;
use Throwable;

/**
 * @property int $id
 * @property string $codigo
 * @property int $tipo_equipo_id
 * @property string $tipo_tecnologia
 * @property string $modelo
 * @property int $fabricante_id
 * @property string $numero_serie
 * @property array<string, mixed>|null $ficha_tecnica
 * @property int $area_id
 * @property int $bahia_id
 * @property string $condicion_actual
 * @property string|null $criticidad ALTA, MEDIA o BAJA; nula si aún no se asignó
 * @property string|null $notas
 * @property bool $activo
 * @property string|null $motivo_inactivo Por qué quedó inactivo, a mano o por el sistema (ver cambiarEstado()); nulo si está activo
 * @property bool $patron_referencia
 * @property-read string $codigo_nombre Calculado: "Tipo de equipo - código" (requiere tipoEquipo)
 * @property bool $requiere_programacion
 * @property int $cliente_id
 * @property int $tenant_id
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read TipoEquipo $tipoEquipo
 * @property-read Fabricante $fabricante
 * @property-read Area $area
 * @property-read Bahia $bahia
 * @property-read Cliente $cliente
 * @property-read Tenant $tenant
 * @property-read EquipoEspecificacionTecnica|null $equipoEspecificacionTecnica
 * @property-read Collection<int, EquipoProgramacion> $equipoProgramaciones
 * @property-read Collection<int, EquipoHistorico> $equipoHistoricos
 * @property-read ServicioTercero|null $patronInicial
 * @property-read Collection<int, EquipoCambioEstado> $cambiosEstado
 */
#[Fillable([
    'codigo', 'tipo_equipo_id', 'tipo_tecnologia', 'modelo', 'fabricante_id',
    'numero_serie', 'ficha_tecnica', 'area_id', 'bahia_id', 'condicion_actual', 'criticidad',
    'notas', 'activo', 'motivo_inactivo', 'patron_referencia', 'requiere_programacion', 'cliente_id', 'tenant_id',
])]
class Equipo extends Model
{
    use SoftDeletes;

    /**
     * Al volver a activar el equipo se olvida por qué estaba inactivo.
     */
    protected static function booted(): void
    {
        static::saving(function (Equipo $equipo): void {
            if ($equipo->activo) {
                $equipo->motivo_inactivo = null;
            }
        });
    }

    /**
     * Activa o inactiva el equipo y lo anota en su historial de estado, con el motivo y
     * quién lo hizo (el usuario autenticado, si lo hay). Al inactivarlo, el motivo también
     * queda en motivo_inactivo para mostrarlo en el listado de equipos.
     *
     * Si un equipo activo queda inactivo, se le avisa por correo a su cliente (ver
     * avisarInhabilitacionAlCliente()); $detalle amplía el motivo solo en ese correo, y
     * $documento (el mantenimiento o la calibración que lo dejó fuera de servicio) va
     * adjunto en PDF.
     */
    public function cambiarEstado(bool $activo, string $motivo, ?User $usuario = null, ?string $detalle = null, Mantenimiento|Calibracion|null $documento = null): void
    {
        $estabaActivo = (bool) $this->activo;
        $usuario ??= auth()->user();

        $this->update(['activo' => $activo, 'motivo_inactivo' => $activo ? null : $motivo]);

        $this->cambiosEstado()->create([
            'activo' => $activo,
            'motivo' => $motivo,
            'user_id' => $usuario?->id,
            'tenant_id' => $this->tenant_id,
        ]);

        if ($estabaActivo && ! $activo) {
            $this->avisarInhabilitacionAlCliente($motivo, $detalle, $usuario, $documento);
        }
    }

    /**
     * Deja el equipo inactivo por un motivo del sistema (ej. "Calibración: Fuera de
     * servicio"), con un detalle opcional y el documento a adjuntar en el correo al cliente.
     */
    public function inactivar(string $motivo, ?string $detalle = null, Mantenimiento|Calibracion|null $documento = null): void
    {
        $this->cambiarEstado(false, $motivo, detalle: $detalle, documento: $documento);
    }

    /**
     * Pone en cola el correo al cliente del equipo avisándole que quedó inhabilitado, y lo
     * anota en el historial de la campanita de quien lo inhabilitó (para que vea si salió o
     * falló). Si el cliente no tiene correo no se envía, y si falla el envío no se frena la
     * inactivación.
     */
    private function avisarInhabilitacionAlCliente(string $motivo, ?string $detalle, ?User $usuario, Mantenimiento|Calibracion|null $documento): void
    {
        $this->loadMissing(['cliente', 'tipoEquipo', 'area', 'bahia']);

        if (blank($this->cliente?->email)) {
            return;
        }

        $envio = IngresoEnvio::create([
            'tipo' => IngresoEnvio::TIPO_EQUIPO_INHABILITADO,
            'equipo_id' => $this->id,
            'cliente_id' => $this->cliente->id,
            'user_id' => $usuario?->id,
            'destinatario' => $this->cliente->nombre,
            'correo' => $this->cliente->email,
            'motivo' => mb_substr($motivo, 0, 255),
            'tenant_id' => $this->tenant_id,
        ]);

        try {
            $correo = new EquipoInhabilitado(
                tenantId: $this->tenant_id,
                cliente: $this->cliente->nombre,
                equipo: [
                    'codigo' => $this->codigo,
                    'tipo_equipo' => $this->tipoEquipo->nombre,
                    'modelo' => $this->modelo,
                    'numero_serie' => $this->numero_serie,
                    'area' => $this->area?->nombre,
                    'bahia' => $this->bahia?->nombre,
                ],
                motivo: $motivo,
                detalle: filled($detalle) && trim((string) $detalle) !== trim($motivo) ? trim((string) $detalle) : null,
                fecha: now()->timezone('America/Lima')->format('d/m/Y h:i a'),
                registradoPor: $usuario?->name,
            );
            $correo->envioId = $envio->id;
            $correo->documento = $documento;

            Mail::to($this->cliente->email)->queue($correo);
        } catch (Throwable $exception) {
            report($exception);
            $envio->marcarFallido($exception->getMessage());
        }
    }

    /**
     * Inactiva el equipo si la novedad reportada en el módulo está marcada para hacerlo
     * (ver Novedad::$inactivar_equipo).
     */
    public function inactivarSiLaNovedadLoPide(?int $novedadId, string $modulo): void
    {
        $novedad = $novedadId === null ? null : Novedad::query()->find($novedadId);

        if ($novedad?->inactivar_equipo) {
            $this->inactivar("Novedad en {$modulo}: {$novedad->nombre}");
        }
    }

    /**
     * Código y nombre del equipo concatenados, ej. "Manómetro - EQ-0001". Se calcula en vez
     * de guardarse para que, si cambia la regla, aplique a todos los equipos.
     *
     * @return Attribute<non-falsy-string, never>
     */
    protected function codigoNombre(): Attribute
    {
        return Attribute::get(fn (): string => "{$this->tipoEquipo->nombre} - {$this->codigo}");
    }

    /**
     * Get the tipo de equipo this equipo belongs to.
     *
     * @return BelongsTo<TipoEquipo, $this>
     */
    public function tipoEquipo(): BelongsTo
    {
        return $this->belongsTo(TipoEquipo::class);
    }

    /**
     * Get the fabricante of this equipo.
     *
     * @return BelongsTo<Fabricante, $this>
     */
    public function fabricante(): BelongsTo
    {
        return $this->belongsTo(Fabricante::class);
    }

    /**
     * Get the area this equipo is located in.
     *
     * @return BelongsTo<Area, $this>
     */
    public function area(): BelongsTo
    {
        return $this->belongsTo(Area::class);
    }

    /**
     * Get the bahia this equipo is located in.
     *
     * @return BelongsTo<Bahia, $this>
     */
    public function bahia(): BelongsTo
    {
        return $this->belongsTo(Bahia::class);
    }

    /**
     * Get the cliente that owns this equipo.
     *
     * @return BelongsTo<Cliente, $this>
     */
    public function cliente(): BelongsTo
    {
        return $this->belongsTo(Cliente::class);
    }

    /**
     * Get the tenant this equipo belongs to.
     *
     * @return BelongsTo<Tenant, $this>
     */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    /**
     * Get the especificacion tecnica of this equipo.
     *
     * @return HasOne<EquipoEspecificacionTecnica, $this>
     */
    public function equipoEspecificacionTecnica(): HasOne
    {
        return $this->hasOne(EquipoEspecificacionTecnica::class);
    }

    /**
     * Get the programaciones de servicio of this equipo.
     *
     * An equipo can have more than one (e.g. one for mantenimiento and another for calibración).
     *
     * @return HasMany<EquipoProgramacion, $this>
     */
    public function equipoProgramaciones(): HasMany
    {
        return $this->hasMany(EquipoProgramacion::class);
    }

    /**
     * Get the documentos of this equipo.
     *
     * @return HasMany<DocumentoEquipo, $this>
     */
    public function equipoDocumentos(): HasMany
    {
        return $this->hasMany(DocumentoEquipo::class);
    }

    /**
     * Get the servicios históricos of this equipo, imported from other systems.
     *
     * @return HasMany<EquipoHistorico, $this>
     */
    public function equipoHistoricos(): HasMany
    {
        return $this->hasMany(EquipoHistorico::class);
    }

    /**
     * Get the certificado inicial of this equipo as patrón de referencia: un servicio de
     * tercero de calibración sin orden de trabajo (ver registrarPatronInicial()).
     *
     * @return HasOne<ServicioTercero, $this>
     */
    public function patronInicial(): HasOne
    {
        return $this->hasOne(ServicioTercero::class)->whereNull('orden_trabajo_id');
    }

    /**
     * Lo que impide subir el certificado inicial del patrón, como subconsultas de withExists():
     * que ya tenga uno, o mantenimientos, calibraciones o servicios de terceros (en sus
     * órdenes de trabajo) o servicios históricos importados.
     *
     * @return array<string, Closure|string>
     */
    public static function impedimentosPatronInicial(): array
    {
        return [
            'patronInicial as patron_inicial_registrado',
            'equipoHistoricos as tiene_historicos',
            'equipoProgramaciones as tiene_servicios' => fn (Builder $programacion) => $programacion
                ->withTrashed()
                ->whereHas('ordenesTrabajo', fn (Builder $orden) => $orden
                    ->whereHas('mantenimientos')
                    ->orWhereHas('calibraciones')
                    ->orWhereHas('serviciosTerceros')),
        ];
    }

    /**
     * Scope a query to also bring what decides whether the equipo can get its certificado
     * inicial de patrón (ver puedeRecibirPatronInicial()), without a query per equipo.
     *
     * @param  Builder<Equipo>  $query
     */
    public function scopeConImpedimentosPatronInicial(Builder $query): void
    {
        $query->withExists(self::impedimentosPatronInicial());
    }

    /**
     * Whether the certificado inicial de patrón can be uploaded: solo a un equipo sin
     * certificado inicial ni servicios registrados todavía.
     */
    public function puedeRecibirPatronInicial(): bool
    {
        if (! array_key_exists('tiene_servicios', $this->attributes)) {
            $this->loadExists(self::impedimentosPatronInicial());
        }

        return ! $this->patron_inicial_registrado && ! $this->tiene_historicos && ! $this->tiene_servicios;
    }

    /**
     * Registra el certificado inicial del patrón: un servicio de tercero de calibración ya
     * finalizado y aprobado, ligado al equipo sin orden de trabajo, con su PDF.
     *
     * @param  array{numero_certificado: string, fecha_servicio: string, empresa_tercero_id: int|string, pdf: UploadedFile}  $datos
     */
    public function registrarPatronInicial(array $datos): ServicioTercero
    {
        $servicio = ServicioTercero::create([
            'equipo_id' => $this->id,
            'tipo_servicio' => 'CALIBRACION',
            'empresa_tercero_id' => $datos['empresa_tercero_id'],
            'numero_certificado' => $datos['numero_certificado'],
            'fecha_servicio' => $datos['fecha_servicio'],
            'fecha_realizacion' => $datos['fecha_servicio'],
            'estado_servicio' => 'FINALIZADO',
            'estado_final_equipo' => 'APROBADO',
            'tenant_id' => $this->tenant_id,
        ]);

        $servicio->update([
            'pdf_servicio' => $datos['pdf']->store("servicios-terceros/{$this->tenant_id}/{$servicio->id}", 'public'),
        ]);

        return $servicio;
    }

    /**
     * Scope a query to the equipos activos: un equipo inactivo no cuenta en el dashboard ni
     * en nada de lo que está por hacer (agenda, agendar, ingresar, recordatorios).
     *
     * @param  Builder<Equipo>  $query
     */
    public function scopeActivos(Builder $query): void
    {
        $query->where('activo', true);
    }

    /**
     * Whether the equipo already has service history: a programación that was ingresada,
     * moved past PENDIENTE or got an orden de trabajo, or an imported servicio histórico.
     * The programación created with the equipo (still PENDIENTE) is not history, but its
     * certificado inicial de patrón is.
     */
    public function tieneTraza(): bool
    {
        return $this->equipoHistoricos()->exists()
            || $this->patronInicial()->exists()
            || $this->equipoProgramaciones()
                ->withTrashed()
                ->where(fn (Builder $programacion) => $programacion
                    ->whereNotNull('ingreso_id')
                    ->orWhere('estado_programacion', '!=', 'PENDIENTE')
                    ->orWhereHas('ordenesTrabajo'))
                ->exists();
    }

    /**
     * El certificado de calibración más reciente del equipo, para citarlo como patrón de
     * referencia en la trazabilidad de otra calibración: el de su última calibración local
     * finalizada o el del último servicio de tercero de calibración con documento, el que
     * tenga la fecha más reciente. Sin ninguno de esos, es su certificado inicial de patrón
     * (que también es un servicio de tercero). El enlace va firmado y sin vencimiento, para
     * abrirlo desde el PDF sin iniciar sesión.
     *
     * @return array{numero: string, fecha: Carbon, url: string, vencimiento: ?string}|null
     */
    public function certificadoCalibracionVigente(): ?array
    {
        $deEsteEquipo = fn (Builder $programacion) => $programacion->withTrashed()->where('equipo_id', $this->id);

        $calibracion = Calibracion::query()
            ->where('tenant_id', $this->tenant_id)
            ->where('estado_calibracion', 'FINALIZADO')
            ->whereHas('ordenTrabajo.equipoProgramacion', $deEsteEquipo)
            ->orderByDesc('fecha_calibracion')
            ->orderByDesc('id')
            ->first();

        $tercero = ServicioTercero::query()
            ->where('tenant_id', $this->tenant_id)
            ->where('tipo_servicio', 'CALIBRACION')
            ->where('estado_servicio', 'FINALIZADO')
            ->whereNotNull('pdf_servicio')
            ->where(fn (Builder $servicio) => $servicio
                ->where('equipo_id', $this->id)
                ->orWhereHas('ordenTrabajo.equipoProgramacion', $deEsteEquipo))
            ->orderByRaw('COALESCE(fecha_servicio, fecha_realizacion) DESC')
            ->orderByDesc('id')
            ->first();

        $fechaTercero = $tercero?->fecha_servicio ?? $tercero?->fecha_realizacion;

        if ($calibracion !== null && ($tercero === null || $fechaTercero === null || $calibracion->fecha_calibracion->gte($fechaTercero))) {
            $certificado = [
                'numero' => $calibracion->versiones()->reorder('numero', 'desc')->value('codigo')
                    ?? VersionDocumento::codigoBase(Calibracion::class, $calibracion->id),
                'fecha' => $calibracion->fecha_calibracion,
                'url' => URL::signedRoute('etiqueta.calibracion.certificado', ['calibracion' => $calibracion->id]),
            ];
        } elseif ($tercero !== null) {
            $certificado = [
                'numero' => $tercero->numero_certificado ?? __('Ver certificado'),
                'fecha' => $fechaTercero ?? $tercero->created_at,
                'url' => URL::signedRoute('etiqueta.servicio-tercero.documento', ['servicio' => $tercero->id]),
            ];
        } else {
            return null;
        }

        // Vence según el intervalo de su programación de calibración más reciente.
        $programacion = $this->equipoProgramaciones
            ->filter(fn (EquipoProgramacion $programacion) => str_contains($programacion->tipo_servicio, 'CALIBRACION'))
            ->sortByDesc('id')
            ->first();

        return [
            ...$certificado,
            'vencimiento' => EquipoProgramacion::calcularFechaProximoServicio(
                $certificado['fecha']->toDateString(),
                $programacion?->intervalo_servicio,
                $programacion?->intervalo_unidad,
            ),
        ];
    }

    /**
     * Get the times this equipo was activated or inactivated, with their motivo.
     *
     * @return HasMany<EquipoCambioEstado, $this>
     */
    public function cambiosEstado(): HasMany
    {
        return $this->hasMany(EquipoCambioEstado::class);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'ficha_tecnica' => 'array',
            'activo' => 'boolean',
            'patron_referencia' => 'boolean',
            'requiere_programacion' => 'boolean',
        ];
    }
}

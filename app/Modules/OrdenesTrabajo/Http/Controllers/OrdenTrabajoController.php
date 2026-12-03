<?php

namespace App\Modules\OrdenesTrabajo\Http\Controllers;

use App\Enums\TenantPermission;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Modules\Calibraciones\Actions\CrearDetallesMedicionCalibracion;
use App\Modules\Calibraciones\Http\Controllers\CalibracionController;
use App\Modules\Calibraciones\Models\Calibracion;
use App\Modules\Despachos\Models\Despacho;
use App\Modules\Equipos\Models\Equipo;
use App\Modules\Equipos\Models\EquipoProgramacion;
use App\Modules\Mantenimientos\Models\Mantenimiento;
use App\Modules\Mantenimientos\Models\MantenimientoCheckList;
use App\Modules\OrdenesTrabajo\Http\Requests\StoreCalibracionAgendamientoRequest;
use App\Modules\OrdenesTrabajo\Http\Requests\StoreDespachoAgendamientoRequest;
use App\Modules\OrdenesTrabajo\Http\Requests\StoreOrdenTrabajoRequest;
use App\Modules\OrdenesTrabajo\Models\OrdenTrabajo;
use App\Modules\ServiciosTerceros\Models\EmpresaTercero;
use App\Modules\ServiciosTerceros\Models\ServicioTercero;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class OrdenTrabajoController extends Controller
{
    /**
     * List the técnicos and empresas terceras that the "Agendar ..." dialogs offer, so
     * they can be opened from any page without every page having to carry them.
     */
    public function opcionesAgendar(Request $request): JsonResponse
    {
        abort_unless($request->user()->canAny([
            TenantPermission::AgendarMantenimiento->value,
            TenantPermission::AgendarCalibracion->value,
            TenantPermission::AgendarDespachos->value,
        ]), 403);

        $tenantId = $request->user()->tenant_id;

        return response()->json([
            'tecnicos' => User::query()->where('tenant_id', $tenantId)->orderBy('name')->get(['id', 'name as nombre']),
            'empresasTerceras' => EmpresaTercero::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre']),
        ]);
    }

    /**
     * List equipos ya recibidos (ingresado en su ingreso) que todavía no tienen una
     * orden de trabajo agendada para mantenimiento, para elegir cuáles quedan listos. Un
     * equipo puede volver a aparecer aquí si su calibración se devolvió a mantenimiento
     * (ver CalibracionController::finalizar()): esa orden de trabajo nueva existe pero
     * todavía no está agendada (listo_para_mantenimiento sigue en false).
     */
    public function equiposListos(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(TenantPermission::AgendarMantenimiento->value), 403);

        $tenantId = $request->user()->tenant_id;

        $equipos = EquipoProgramacion::query()
            ->listosParaMantenimiento($tenantId)
            ->with([
                ...self::relacionesEquipoAgendar('equipo'),
                'ordenesTrabajo' => fn ($query) => $query->where('listo_para_mantenimiento', false),
            ])
            ->orderBy('id')
            ->get(['id', 'equipo_id', 'tipo_servicio']);

        return response()->json($equipos->map(function (EquipoProgramacion $programacion) {
            $ordenPendiente = $programacion->ordenesTrabajo->first();

            return [
                'id' => $programacion->id,
                'devolucion' => $ordenPendiente !== null && $ordenPendiente->devolucion,
                'requiere_calibracion' => in_array('CALIBRACION', explode(',', $programacion->tipo_servicio), true),
                'equipo' => self::datosEquipoAgendar($programacion->equipo),
            ];
        })->values());
    }

    /**
     * Create an orden de trabajo for every equipo marcado con listo_para_mantenimiento,
     * con un código secuencial por tenant (OT-0001, OT-0002...). Si además se asignó a
     * un tercero, crea el servicio_tercero correspondiente (y, si también se le asignó la
     * calibración, la orden queda con calibracion_asignado_tercero); si no, crea el
     * mantenimiento con el técnico elegido y su checklist, copiado del tipo de equipo.
     */
    public function store(StoreOrdenTrabajoRequest $request): RedirectResponse
    {
        $tenantId = $request->user()->tenant_id;
        $equiposListos = $request->validated('equipos_listos', []);

        $programaciones = EquipoProgramacion::query()
            ->whereIn('id', array_column($equiposListos, 'id'))
            ->with('equipo.tipoEquipo.tipoEquipoCheckList')
            ->get()
            ->keyBy('id');

        DB::transaction(function () use ($equiposListos, $programaciones, $tenantId) {
            $siguienteNumero = OrdenTrabajo::siguienteNumero($tenantId);

            // Un equipo puede llegar aquí con una orden de trabajo ya creada pero sin
            // agendar todavía (ver CalibracionController::finalizar(), que crea una al
            // devolver a mantenimiento): se reutiliza esa misma orden en vez de crear
            // otra, para que no se quede huérfana y el equipo no vuelva a aparecer en
            // esta lista después de agendarlo.
            $ordenesPendientes = OrdenTrabajo::query()
                ->whereIn('equipo_programacion_id', array_column($equiposListos, 'id'))
                ->where('listo_para_mantenimiento', false)
                ->get()
                ->keyBy('equipo_programacion_id');

            foreach ($equiposListos as $equipo) {
                if (! $equipo['listo_para_mantenimiento']) {
                    continue;
                }

                $ordenPendiente = $ordenesPendientes->get($equipo['id']);
                $programacion = $programaciones[$equipo['id']];

                // Solo aplica si la programación del equipo incluye calibración.
                $calibracionTercero = $equipo['calibracion_asignado_tercero']
                    && in_array('CALIBRACION', explode(',', $programacion->tipo_servicio), true);

                if ($ordenPendiente) {
                    $ordenPendiente->update([
                        'fecha_programada_orden_trabajo' => now()->toDateString(),
                        'estado' => 'EN_BAHIA',
                        'listo_para_mantenimiento' => true,
                        'mantenimiento_asignado_tercero' => $equipo['mantenimiento_asignado_tercero'],
                        'calibracion_asignado_tercero' => $calibracionTercero,
                    ]);

                    $ordenTrabajo = $ordenPendiente;
                } else {
                    $ordenTrabajo = OrdenTrabajo::create([
                        'codigo' => 'OT-'.str_pad((string) $siguienteNumero, 4, '0', STR_PAD_LEFT),
                        'equipo_programacion_id' => $equipo['id'],
                        'fecha_programada_orden_trabajo' => now()->toDateString(),
                        'estado' => 'EN_BAHIA',
                        'listo_para_mantenimiento' => true,
                        'mantenimiento_asignado_tercero' => $equipo['mantenimiento_asignado_tercero'],
                        'calibracion_asignado_tercero' => $calibracionTercero,
                        'tenant_id' => $tenantId,
                    ]);

                    $siguienteNumero++;
                }

                if ($equipo['mantenimiento_asignado_tercero']) {
                    ServicioTercero::create([
                        'orden_trabajo_id' => $ordenTrabajo->id,
                        'fecha_programada' => $equipo['fecha_programada'] ?? now()->toDateString(),
                        'tipo_servicio' => 'MANTENIMIENTO',
                        'empresa_tercero_id' => $equipo['empresa_tercero_id'] ?? null,
                        'codigo_compra' => $equipo['codigo_compra'] ?? null,
                        'codigo_despacho' => $equipo['codigo_despacho'] ?? null,
                        'tenant_id' => $tenantId,
                    ]);
                } else {
                    $mantenimiento = Mantenimiento::create([
                        'orden_trabajo_id' => $ordenTrabajo->id,
                        'tipo_mantenimiento' => $programacion->tipo_mantenimiento,
                        'fecha_mantenimiento' => now()->toDateString(),
                        'fecha_programada' => $equipo['fecha_programada'] ?? now()->toDateString(),
                        'tecnico_id' => $equipo['tecnico_id'] ?? null,
                        'novedad_id' => $equipo['novedad_id'] ?? null,
                        'tenant_id' => $tenantId,
                    ]);

                    foreach ($programacion->equipo->tipoEquipo->tipoEquipoCheckList as $checkListItem) {
                        MantenimientoCheckList::create([
                            'mantenimiento_id' => $mantenimiento->id,
                            'tipo_equipo_check_list_id' => $checkListItem->id,
                            'tenant_id' => $tenantId,
                        ]);
                    }
                }
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Mantenimiento agendado.')]);

        return back();
    }

    /**
     * List ordenes de trabajo con el mantenimiento finalizado que todavía no quedan
     * listas para calibración, para elegir cuáles agendar.
     */
    public function equiposListosCalibracion(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(TenantPermission::AgendarCalibracion->value), 403);

        $tenantId = $request->user()->tenant_id;

        $ordenes = OrdenTrabajo::query()
            ->listosParaCalibracion($tenantId)
            ->with(self::relacionesEquipoAgendar('equipoProgramacion.equipo'))
            ->orderBy('id')
            ->get(['id', 'equipo_programacion_id']);

        return response()->json($ordenes->map(fn (OrdenTrabajo $orden) => [
            'id' => $orden->id,
            'equipo' => self::datosEquipoAgendar($orden->equipoProgramacion->equipo),
        ])->values());
    }

    /**
     * Mark every orden de trabajo marcada con listo_para_calibracion. Si además se
     * asignó a un tercero, crea el servicio_tercero correspondiente; si no, crea la
     * calibración con el técnico elegido (el resto de sus datos se completan cuando se
     * realice).
     */
    public function storeCalibracion(StoreCalibracionAgendamientoRequest $request): RedirectResponse
    {
        $tenantId = $request->user()->tenant_id;
        $ordenesListas = $request->validated('ordenes_listas', []);

        $ordenes = OrdenTrabajo::query()
            ->whereIn('id', array_column($ordenesListas, 'id'))
            ->with('equipoProgramacion.equipo.equipoEspecificacionTecnica')
            ->get()
            ->keyBy('id');

        DB::transaction(function () use ($ordenesListas, $ordenes, $tenantId) {
            foreach ($ordenesListas as $datos) {
                if (! $datos['listo_para_calibracion']) {
                    continue;
                }

                $ordenTrabajo = $ordenes[$datos['id']];

                $ordenTrabajo->update([
                    'listo_para_calibracion' => true,
                    'calibracion_asignado_tercero' => $datos['calibracion_asignado_tercero'],
                ]);

                if ($datos['calibracion_asignado_tercero']) {
                    ServicioTercero::create([
                        'orden_trabajo_id' => $ordenTrabajo->id,
                        'fecha_programada' => $datos['fecha_programada'] ?? now()->toDateString(),
                        'tipo_servicio' => 'CALIBRACION',
                        'empresa_tercero_id' => $datos['empresa_tercero_id'] ?? null,
                        'tenant_id' => $tenantId,
                    ]);
                } else {
                    $calibracion = Calibracion::create([
                        'orden_trabajo_id' => $ordenTrabajo->id,
                        'fecha_calibracion' => now()->toDateString(),
                        'fecha_programada' => $datos['fecha_programada'] ?? now()->toDateString(),
                        'tecnico_id' => $datos['tecnico_id'] ?? null,
                        'novedad_id' => $datos['novedad_id'] ?? null,
                        'tenant_id' => $tenantId,
                    ]);

                    app(CrearDetallesMedicionCalibracion::class)->handle($calibracion);
                }
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Calibración agendada.')]);

        return back();
    }

    /**
     * List despachos creados (al finalizar una calibración, ver
     * CalibracionController::finalizar()) que todavía no tienen técnico de entrega
     * asignado, para elegir quién los entrega.
     */
    public function despachosListos(Request $request): JsonResponse
    {
        abort_unless($request->user()->can(TenantPermission::AgendarDespachos->value), 403);

        $tenantId = $request->user()->tenant_id;

        $despachos = Despacho::query()
            ->listosParaAgendar($tenantId)
            ->with(self::relacionesEquipoAgendar('ordenTrabajo.equipoProgramacion.equipo'))
            ->orderBy('id')
            ->get(['id', 'orden_trabajo_id', 'entrega_autorizada']);

        return response()->json($despachos->map(fn (Despacho $despacho) => [
            'id' => $despacho->id,
            'entrega_autorizada' => $despacho->entrega_autorizada,
            'equipo' => self::datosEquipoAgendar($despacho->ordenTrabajo->equipoProgramacion->equipo),
        ])->values());
    }

    /**
     * Assign the técnico de entrega (y si quedó autorizada la entrega) to every despacho
     * con técnico elegido. Uno sin técnico se deja sin tocar, para revisarlo después.
     */
    public function storeDespacho(StoreDespachoAgendamientoRequest $request): RedirectResponse
    {
        $despachosListos = $request->validated('despachos_listos', []);

        $despachos = Despacho::query()
            ->whereIn('id', array_column($despachosListos, 'id'))
            ->get()
            ->keyBy('id');

        DB::transaction(function () use ($despachosListos, $despachos) {
            foreach ($despachosListos as $datos) {
                if (empty($datos['tecnico_id'])) {
                    continue;
                }

                $despachos[$datos['id']]->update([
                    'tecnico_entrega_id' => $datos['tecnico_id'],
                    'fecha_programada' => $datos['fecha_programada'] ?? null,
                    'entrega_autorizada' => $datos['entrega_autorizada'],
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Despacho agendado.')]);

        return back();
    }

    /**
     * Relaciones a cargar del equipo (en la ruta $ruta) para las modales de agendar.
     *
     * @return list<string>
     */
    private static function relacionesEquipoAgendar(string $ruta): array
    {
        return [
            "{$ruta}:id,codigo,modelo,numero_serie,cliente_id,tipo_equipo_id,area_id,bahia_id",
            "{$ruta}.cliente:id,nombre",
            "{$ruta}.tipoEquipo:id,nombre,tipo_mantenimiento",
            "{$ruta}.area:id,nombre",
            "{$ruta}.bahia:id,nombre",
        ];
    }

    /**
     * Datos del equipo en las modales de agendar (mantenimiento, calibración y
     * despachos): los mismos de la columna "Equipo" de las tablas, más cliente y ubicación.
     *
     * @return array{id: int, codigo: string, modelo: string, numero_serie: string|null, tipo_equipo: array{nombre: string, tipo_mantenimiento: string|null}, cliente: array{nombre: string}|null, area: array{nombre: string}|null, bahia: array{nombre: string}|null}
     */
    private static function datosEquipoAgendar(Equipo $equipo): array
    {
        return [
            'id' => $equipo->id,
            'codigo' => $equipo->codigo,
            'modelo' => $equipo->modelo,
            'numero_serie' => $equipo->numero_serie,
            'tipo_equipo' => [
                'nombre' => $equipo->tipoEquipo->nombre,
                'tipo_mantenimiento' => $equipo->tipoEquipo->tipo_mantenimiento,
            ],
            'cliente' => $equipo->cliente ? ['nombre' => $equipo->cliente->nombre] : null,
            'area' => $equipo->area ? ['nombre' => $equipo->area->nombre] : null,
            'bahia' => $equipo->bahia ? ['nombre' => $equipo->bahia->nombre] : null,
        ];
    }
}

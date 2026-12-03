<?php

namespace App\Modules\ServiciosTerceros\Http\Controllers;

use App\Actions\Etiquetas\GenerarEtiquetaServicio;
use App\Http\Controllers\Controller;
use App\Modules\Despachos\Models\Despacho;
use App\Modules\Equipos\Models\EquipoProgramacion;
use App\Modules\OrdenesTrabajo\Http\Controllers\OrdenTrabajoController;
use App\Modules\OrdenesTrabajo\Models\OrdenTrabajo;
use App\Modules\OrdenesTrabajo\Models\TiempoServicio;
use App\Modules\ServiciosTerceros\Http\Requests\FinalizarServicioTerceroRequest;
use App\Modules\ServiciosTerceros\Http\Requests\GuardarCodigosServicioTerceroRequest;
use App\Modules\ServiciosTerceros\Http\Requests\UpdateServicioTerceroRequest;
use App\Modules\ServiciosTerceros\Models\ServicioTercero;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Inertia\Inertia;

class ServicioTerceroController extends Controller
{
    /**
     * Servicios de tercero del tenant de un tipo (MANTENIMIENTO o CALIBRACION), listos
     * para las tablas "Tercero" de Mantenimientos y Calibraciones, con el tiempo_servicio
     * abierto de cada uno (si ya se inició). Sin tipo trae los de ambos; con equipo, solo
     * los de ese equipo (ver EquipoController::historial()).
     *
     * @return Collection<int, array<string, mixed>>
     */
    public static function listar(int $tenantId, ?string $tipoServicio, ?int $equipoId = null): Collection
    {
        $tiemposActivos = TiempoServicio::query()
            ->where('tenant_id', $tenantId)
            ->when($tipoServicio !== null, fn (Builder $query) => $query->where('tipo_servicio', $tipoServicio))
            ->where('es_tercero', true)
            ->where('estado_tiempo', 'INICIO')
            ->whereNull('fin')
            ->get(['orden_trabajo_id', 'tipo_servicio', 'inicio'])
            ->keyBy(fn (TiempoServicio $tiempo): string => "{$tiempo->orden_trabajo_id}-{$tiempo->tipo_servicio}");

        return ServicioTercero::query()
            ->where('tenant_id', $tenantId)
            ->when($tipoServicio !== null, fn (Builder $query) => $query->where('tipo_servicio', $tipoServicio))
            // El certificado inicial de un patrón (sin orden de trabajo) solo se ve en el historial del equipo.
            ->when($equipoId === null, fn (Builder $query) => $query->whereNotNull('orden_trabajo_id'))
            ->when($equipoId !== null, fn (Builder $query) => $query->where(fn (Builder $delEquipo) => $delEquipo
                ->where('equipo_id', $equipoId)
                ->orWhereHas(
                    'ordenTrabajo.equipoProgramacion',
                    fn (Builder $programacion) => $programacion->where('equipo_id', $equipoId),
                )))
            ->with([
                'ordenTrabajo:id,codigo,equipo_programacion_id',
                'ordenTrabajo.equipoProgramacion:id,equipo_id',
                'ordenTrabajo.equipoProgramacion.equipo:id,codigo,modelo,numero_serie,tipo_equipo_id,cliente_id,activo',
                'ordenTrabajo.equipoProgramacion.equipo.tipoEquipo:id,nombre,tipo_mantenimiento',
                'ordenTrabajo.equipoProgramacion.equipo.cliente:id,nombre',
                'equipo:id,codigo,modelo,numero_serie,tipo_equipo_id,cliente_id,activo',
                'equipo.tipoEquipo:id,nombre,tipo_mantenimiento',
                'equipo.cliente:id,nombre',
                'empresaTercero:id,nombre',
            ])
            ->latest()
            ->get()
            ->map(fn (ServicioTercero $servicio) => [
                'id' => $servicio->id,
                // El historial de un equipo inactivo se sigue viendo, pero marcado (tachado).
                'equipo_activo' => (bool) $servicio->equipoDelServicio()?->activo,
                'es_patron_inicial' => $servicio->esPatronInicial(),
                'tipo_servicio' => $servicio->tipo_servicio,
                'codigo_compra' => $servicio->codigo_compra,
                'codigo_despacho' => $servicio->codigo_despacho,
                'numero_certificado' => $servicio->numero_certificado,
                'fecha_servicio' => $servicio->fecha_servicio?->toDateString(),
                'fecha' => $servicio->created_at->toDateString(),
                'fecha_programada' => $servicio->fecha_programada?->toDateString(),
                'fecha_realizacion' => $servicio->fecha_realizacion?->toDateString(),
                'orden_trabajo_codigo' => $servicio->ordenTrabajo?->codigo,
                'equipo_codigo' => $servicio->equipoDelServicio()?->codigo,
                'equipo_modelo' => $servicio->equipoDelServicio()?->modelo,
                'equipo_tipo' => $servicio->equipoDelServicio()?->tipoEquipo?->nombre,
                'equipo_clase' => $servicio->equipoDelServicio()?->tipoEquipo?->tipo_mantenimiento,
                'equipo_serie' => $servicio->equipoDelServicio()?->numero_serie,
                'cliente_nombre' => $servicio->equipoDelServicio()?->cliente?->nombre,
                'empresa_tercero_id' => $servicio->empresa_tercero_id,
                'empresa_tercero_nombre' => $servicio->empresaTercero->nombre,
                'pdf_url' => $servicio->pdfUrl(),
                'tiempo_servicio_inicio' => $tiemposActivos->get("{$servicio->orden_trabajo_id}-{$servicio->tipo_servicio}")?->inicio->toIso8601String(),
                'estado_servicio' => $servicio->estado_servicio,
                'estado_final_equipo' => $servicio->estado_final_equipo,
                're_agendar' => $servicio->re_agendar,
            ]);
    }

    /**
     * Start the servicio de tercero: opens a tiempo_servicio (es_tercero = true) with
     * estado_tiempo = INICIO y sin fin, para medir cuánto dura. Se puede volver a
     * iniciar más adelante, así que no valida que no haya uno ya abierto. El servicio
     * pasa a EN_PROCESO.
     */
    public function iniciar(ServicioTercero $servicioTercero): RedirectResponse
    {
        Gate::authorize('iniciar', $servicioTercero);

        TiempoServicio::create([
            'orden_trabajo_id' => $servicioTercero->orden_trabajo_id,
            'tipo_servicio' => $servicioTercero->tipo_servicio,
            'inicio' => now(),
            'estado_tiempo' => 'INICIO',
            'es_tercero' => true,
            'tenant_id' => $servicioTercero->tenant_id,
        ]);

        $servicioTercero->update(['estado_servicio' => 'EN_PROCESO']);

        return back();
    }

    /**
     * Update the servicio de tercero: la empresa que lo realiza, el N° del certificado y la
     * fecha en que lo hizo (ambos opcionales) y, si se sube, el
     * documento (PDF) del servicio, que reemplaza al anterior.
     */
    public function update(UpdateServicioTerceroRequest $request, ServicioTercero $servicioTercero): RedirectResponse
    {
        $datos = [
            'empresa_tercero_id' => $request->validated('empresa_tercero_id'),
            'numero_certificado' => $request->validated('numero_certificado'),
            'fecha_servicio' => $request->validated('fecha_servicio'),
            // Solped y OB solo aplican a los servicios de mantenimiento.
            ...($servicioTercero->tipo_servicio === 'MANTENIMIENTO' ? [
                'codigo_compra' => $request->validated('codigo_compra'),
                'codigo_despacho' => $request->validated('codigo_despacho'),
            ] : []),
        ];

        if ($request->hasFile('pdf_servicio')) {
            $servicioTercero->deletePdf();

            $datos['pdf_servicio'] = $request->file('pdf_servicio')
                ->store("servicios-terceros/{$servicioTercero->tenant_id}/{$servicioTercero->id}", 'public');
        }

        $servicioTercero->update($datos);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Servicio de tercero actualizado.')]);

        return back();
    }

    /**
     * Etiqueta (PDF) para pegar en un equipo que atendió un tercero, de mantenimiento o de
     * calibración según el servicio, sea el equipo tipo A o B, solo si el servicio terminó
     * aprobado. Lleva la fecha y el N° de certificado que
     * registró el tercero, y su QR abre el documento que este entregó (enlace firmado sin
     * vencimiento, ver SeguimientoIngresoController::documentoTerceroEtiqueta()).
     */
    public function etiqueta(ServicioTercero $servicioTercero, GenerarEtiquetaServicio $generarEtiqueta): HttpResponse
    {
        // El certificado inicial de un patrón no tiene programación de la que sacar el próximo servicio.
        abort_if($servicioTercero->esPatronInicial(), 404);

        $servicioTercero->load(['ordenTrabajo.equipoProgramacion.equipo.tipoEquipo', 'empresaTercero']);
        $programacion = $servicioTercero->ordenTrabajo->equipoProgramacion;
        $esMantenimiento = $servicioTercero->tipo_servicio === 'MANTENIMIENTO';

        abort_unless(
            $servicioTercero->tenant_id === auth()->user()->tenant_id
                && $servicioTercero->estado_servicio === 'FINALIZADO'
                && $servicioTercero->estado_final_equipo === 'APROBADO',
            404,
        );

        Gate::authorize('verPdf', $servicioTercero);

        // La fecha que registró el tercero; si no la registró, el día en que se finalizó.
        $fechaServicio = $servicioTercero->fecha_servicio ?? $servicioTercero->fecha_realizacion ?? $servicioTercero->updated_at;

        $pdf = $generarEtiqueta->handle(
            equipo: $programacion->equipo,
            titulo: $esMantenimiento ? 'MANTENIMIENTO' : 'CALIBRADO',
            servicio: $esMantenimiento ? 'mantenimiento' : 'calibración',
            fechaServicio: $fechaServicio,
            fechaProximoServicio: EquipoProgramacion::calcularFechaProximoServicio(
                $fechaServicio->toDateString(),
                $programacion->intervalo_servicio,
                $programacion->intervalo_unidad,
            ),
            urlDocumento: URL::signedRoute('etiqueta.servicio-tercero.documento', ['servicio' => $servicioTercero->id]),
            rotuloDocumento: 'Cert. N°',
            numeroDocumento: $servicioTercero->numero_certificado ?: '—',
            tecnico: $servicioTercero->empresaTercero?->nombre,
            rotuloTecnico: 'Laboratorio',
        );

        $nombre = $esMantenimiento ? 'etiqueta-mantenimiento-' : 'etiqueta-calibracion-';

        return response($pdf, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$nombre.$programacion->equipo->codigo.'.pdf"',
        ]);
    }

    /**
     * Guarda el código de compra y el de despacho (ambos opcionales) de un servicio de
     * tercero de mantenimiento que sigue en curso. No aplica a los de calibración.
     */
    public function guardarCodigos(GuardarCodigosServicioTerceroRequest $request, ServicioTercero $servicioTercero): RedirectResponse
    {
        abort_unless($servicioTercero->tipo_servicio === 'MANTENIMIENTO', 404);

        $servicioTercero->update([
            'codigo_compra' => $request->validated('codigo_compra'),
            'codigo_despacho' => $request->validated('codigo_despacho'),
        ]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Códigos guardados.')]);

        return back();
    }

    /**
     * Finish the servicio de tercero: guarda el documento (PDF) del servicio y el
     * estado final del equipo, y cierra el tiempo_servicio en curso. Si es un mantenimiento
     * que quedó APROBADO y la orden también tiene la calibración asignada a tercero, el
     * equipo no va a despacho: pasa a calibración, con un servicio de tercero de calibración
     * con el mismo laboratorio. Si no, al quedar APROBADO
     * crea el despacho de la orden de trabajo (sin técnico todavía) para "Agendar
     * Despachos" (ver OrdenTrabajoController::despachosListos()) y, si el servicio es de
     * calibración, marca la orden como calibracion_finalizado. Si quedó FUERA_DE_SERVICIO y se
     * pidió re-agendar, crea una nueva orden de trabajo para el mismo equipo (sin agendar
     * todavía) para que vuelva a aparecer en "Agendar Mantenimiento"; si el servicio es de
     * calibración, la nueva orden se marca como devolución, igual que al devolver una
     * calibración local a mantenimiento.
     */
    public function finalizar(FinalizarServicioTerceroRequest $request, ServicioTercero $servicioTercero): RedirectResponse
    {
        DB::transaction(function () use ($request, $servicioTercero): void {
            $estadoFinal = $request->validated('estado_final_equipo');
            $reAgendar = $estadoFinal === 'FUERA_DE_SERVICIO' && $request->validated('re_agendar');

            $servicioTercero->deletePdf();

            $servicioTercero->update([
                'estado_servicio' => 'FINALIZADO',
                'estado_final_equipo' => $estadoFinal,
                're_agendar' => $reAgendar,
                'numero_certificado' => $request->validated('numero_certificado'),
                'fecha_servicio' => $request->validated('fecha_servicio'),
                // El Solped y la OB no se tocan: se digitan al agendar (y se corrigen al editar).
                'pdf_servicio' => $request->file('pdf_servicio')
                    ->store("servicios-terceros/{$servicioTercero->tenant_id}/{$servicioTercero->id}", 'public'),
            ]);

            $ordenTrabajo = $servicioTercero->ordenTrabajo;
            $pasaACalibracionTercero = $servicioTercero->tipo_servicio === 'MANTENIMIENTO'
                && $ordenTrabajo?->calibracion_asignado_tercero
                && $ordenTrabajo->requiere_calibracion;

            if ($estadoFinal === 'APROBADO' && $pasaACalibracionTercero) {
                // Se marca lista antes de crear el servicio para que este registre el
                // seguimiento de la calibración (ver ServicioTercero::booted()).
                $ordenTrabajo->update([
                    'mantenimiento_finalizado' => true,
                    'listo_para_calibracion' => true,
                ]);

                ServicioTercero::create([
                    'orden_trabajo_id' => $ordenTrabajo->id,
                    'fecha_programada' => now()->toDateString(),
                    'tipo_servicio' => 'CALIBRACION',
                    'empresa_tercero_id' => $servicioTercero->empresa_tercero_id,
                    'tenant_id' => $servicioTercero->tenant_id,
                ]);
            } elseif ($estadoFinal === 'APROBADO') {
                if ($servicioTercero->tipo_servicio === 'CALIBRACION') {
                    $servicioTercero->ordenTrabajo->update(['calibracion_finalizado' => true]);
                }

                Despacho::create([
                    'orden_trabajo_id' => $servicioTercero->orden_trabajo_id,
                    'tenant_id' => $servicioTercero->tenant_id,
                ]);
            }

            if ($reAgendar) {
                $siguienteNumero = OrdenTrabajo::siguienteNumero($servicioTercero->tenant_id);

                OrdenTrabajo::create([
                    'codigo' => 'OT-'.str_pad((string) $siguienteNumero, 4, '0', STR_PAD_LEFT),
                    'equipo_programacion_id' => $servicioTercero->ordenTrabajo->equipo_programacion_id,
                    'fecha_programada_orden_trabajo' => now()->toDateString(),
                    'estado' => 'EN_BAHIA',
                    'devolucion' => $servicioTercero->tipo_servicio === 'CALIBRACION',
                    'tenant_id' => $servicioTercero->tenant_id,
                ]);
            }

            $tiempoServicio = TiempoServicio::query()
                ->where('orden_trabajo_id', $servicioTercero->orden_trabajo_id)
                ->where('tipo_servicio', $servicioTercero->tipo_servicio)
                ->where('estado_tiempo', 'INICIO')
                ->whereNull('fin')
                ->latest('id')
                ->first();

            if ($tiempoServicio) {
                $fin = now();
                $segundos = (int) $tiempoServicio->inicio->diffInSeconds($fin);

                $tiempoServicio->update([
                    'fin' => $fin,
                    'duracion' => sprintf('%02d:%02d:%02d', intdiv($segundos, 3600), intdiv($segundos % 3600, 60), $segundos % 60),
                    'estado_tiempo' => 'FIN',
                ]);
            }
        });

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Servicio de tercero finalizado.')]);

        return back();
    }

    /**
     * Remove the specified servicio de tercero.
     */
    public function destroy(ServicioTercero $servicioTercero): RedirectResponse
    {
        Gate::authorize('delete', $servicioTercero);

        $servicioTercero->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Servicio de tercero eliminado.')]);

        return back();
    }
}

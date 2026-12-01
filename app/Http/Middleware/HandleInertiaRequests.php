<?php

namespace App\Http\Middleware;

use App\Enums\TenantPermission;
use App\Enums\TipoImportacion;
use App\Models\AjustePlataforma;
use App\Models\Empresa;
use App\Models\Tenant;
use App\Models\User;
use App\Modules\Calibraciones\Models\Calibracion;
use App\Modules\Despachos\Models\Despacho;
use App\Modules\Equipos\Models\EquipoProgramacion;
use App\Modules\Importaciones\Models\Importacion;
use App\Modules\Ingresos\Models\Ingreso;
use App\Modules\Ingresos\Models\IngresoEnvio;
use App\Modules\Mantenimientos\Models\Mantenimiento;
use App\Modules\OrdenesTrabajo\Models\OrdenTrabajo;
use App\Modules\ServiciosTerceros\Models\ServicioTercero;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        // Siempre el usuario del laboratorio (guard "web"): en el portal de clientes el guard
        // por defecto es "cliente", y un cliente no tiene permisos, pendientes ni menú.
        $user = $request->user('web');

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
                'permissions' => fn () => $user?->tenant_id
                    ? $user->getAllPermissions()->pluck('name')->sort()->values()
                    : [],
            ],
            'multiTenant' => (bool) config('app.multi_tenant'),
            'plataforma' => fn () => $this->plataforma(),
            'empresa' => fn () => $this->brand($user),
            'pendientes' => fn () => $this->pendientes($user),
            'porAgendar' => fn () => $this->porAgendar($user),
            'importacionesSinLeer' => fn () => $this->importacionesSinLeer($user),
            // Los recorridos guiados del laboratorio que ya vio (el portal manda los del cliente).
            'recorridosVistos' => fn () => $user?->recorridosVistos() ?? [],
            'notificacionesSinLeer' => fn () => $this->notificacionesSinLeer($user),
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * Get the trabajos que siguen pendientes (sin finalizar), para los badges del menú:
     * ingresos por recibir, mantenimientos y calibraciones, locales (aún sin terminar) y de tercero (servicio
     * sin estado final), y los despachos cuya entrega no se ha recibido. Cada grupo es
     * null si el usuario no tiene permiso para verlo; los de tercero son 0 sin el permiso de terceros.
     *
     * @return array{
     *     mantenimientos: array{local: int, tercero: int}|null,
     *     calibraciones: array{local: int, tercero: int}|null,
     *     despachos: int|null,
     *     ingresos: int|null,
     * }|null
     */
    private function pendientes(?User $user): ?array
    {
        if (! $user?->tenant_id) {
            return null;
        }

        $tenantId = $user->tenant_id;

        $tercerosPendientes = fn (string $tipoServicio): int => $user->can(TenantPermission::tercerosDe($tipoServicio)->value)
            ? ServicioTercero::query()
                ->where('tenant_id', $tenantId)
                ->where('tipo_servicio', $tipoServicio)
                ->whereNull('estado_final_equipo')
                ->count()
            : 0;

        return [
            'mantenimientos' => $user->can(TenantPermission::MantenimientosVer->value) ? [
                'local' => Mantenimiento::query()
                    ->where('tenant_id', $tenantId)
                    ->visiblesPara($user)
                    ->where('estado_mantenimiento', '!=', 'FINALIZADO')
                    ->count(),
                'tercero' => $tercerosPendientes('MANTENIMIENTO'),
            ] : null,
            'calibraciones' => $user->can(TenantPermission::CalibracionesVer->value) ? [
                'local' => Calibracion::query()
                    ->where('tenant_id', $tenantId)
                    ->visiblesPara($user)
                    ->whereIn('estado_calibracion', ['PENDIENTE', 'EN_PROCESO'])
                    ->count(),
                'tercero' => $tercerosPendientes('CALIBRACION'),
            ] : null,
            'despachos' => $user->can(TenantPermission::DespachosVer->value)
                ? Despacho::query()
                    ->where('tenant_id', $tenantId)
                    ->visiblesPara($user)
                    ->where('entrega_recibida', false)
                    ->count()
                : null,
            'ingresos' => $user->can(TenantPermission::IngresosVer->value)
                ? Ingreso::query()
                    ->where('tenant_id', $tenantId)
                    ->where('estado_ingreso', 'PENDIENTE')
                    ->count()
                : null,
        ];
    }

    /**
     * Cuántos mantenimientos, calibraciones y despachos están listos para agendarse, para
     * los atajos del menú superior (ver OrdenTrabajoController::equiposListos(),
     * equiposListosCalibracion() y despachosListos()). Cada contador es null si el usuario
     * no tiene el permiso de agendar ese servicio; todo es null si no tiene ninguno.
     *
     * @return array{mantenimiento: int|null, calibracion: int|null, despachos: int|null}|null
     */
    private function porAgendar(?User $user): ?array
    {
        if (! $user?->tenant_id) {
            return null;
        }

        $tenantId = $user->tenant_id;
        $puedeMantenimiento = $user->can(TenantPermission::AgendarMantenimiento->value);
        $puedeCalibracion = $user->can(TenantPermission::AgendarCalibracion->value);
        $puedeDespachos = $user->can(TenantPermission::AgendarDespachos->value);

        if (! $puedeMantenimiento && ! $puedeCalibracion && ! $puedeDespachos) {
            return null;
        }

        return [
            'mantenimiento' => $puedeMantenimiento ? EquipoProgramacion::query()->listosParaMantenimiento($tenantId)->count() : null,
            'calibracion' => $puedeCalibracion ? OrdenTrabajo::query()->listosParaCalibracion($tenantId)->count() : null,
            'despachos' => $puedeDespachos ? Despacho::query()->listosParaAgendar($tenantId)->count() : null,
        ];
    }

    /**
     * Cuántas importaciones del usuario (de cualquier tipo) terminaron y aún no revisa, para
     * el globito del botón Importar (null si no puede importar nada).
     */
    private function importacionesSinLeer(?User $user): ?int
    {
        if (! $user?->tenant_id || ! TipoImportacion::algunoPermitidoPara($user)) {
            return null;
        }

        return Importacion::query()
            ->where('user_id', $user->id)
            ->sinLeer()
            ->count();
    }

    /**
     * Cuántos correos que disparó el usuario (de ingreso o avisos de equipo inhabilitado) ya
     * salieron o fallaron y aún no ve, para el globito de la campanita (null fuera de un
     * laboratorio). Cualquiera puede inhabilitar un equipo, así que todos tienen campanita.
     */
    private function notificacionesSinLeer(?User $user): ?int
    {
        if (! $user?->tenant_id) {
            return null;
        }

        return IngresoEnvio::query()
            ->where('user_id', $user->id)
            ->sinLeer()
            ->count();
    }

    /**
     * Public identity of the platform, shown to guests on the welcome page. Con un solo
     * laboratorio (MULTI_TENANT=false) es la de su empresa, si ya la registró.
     *
     * @return array{nombre: string, logo_url: string|null}
     */
    private function plataforma(): array
    {
        $empresa = $this->empresaPrincipal();

        if ($empresa) {
            return ['nombre' => $empresa->nombre, 'logo_url' => $empresa->logoUrl()];
        }

        $ajuste = AjustePlataforma::query()->first();

        return [
            'nombre' => $ajuste?->nombre ?: config('app.name'),
            'logo_url' => $ajuste?->logoUrl(),
        ];
    }

    /**
     * Get the name, logo and colors the interface shows in place of the app branding.
     *
     * @return array{nombre: string, logo_url: string|null, color_tema: string|null, color_nav: string|null}|null
     */
    private function brand(?User $user): ?array
    {
        // Con un solo laboratorio, también los invitados (bienvenida, login, seguimiento)
        // ven los colores de su empresa.
        $empresa = $user?->tenant_id
            ? Empresa::query()->where('tenant_id', $user->tenant_id)->first()
            : $this->empresaPrincipal();

        return $empresa ? [
            'nombre' => $empresa->nombre,
            'logo_url' => $empresa->logoUrl(),
            'color_tema' => $empresa->color_tema,
            'color_nav' => $empresa->color_nav,
        ] : null;
    }

    /**
     * La empresa del único laboratorio cuando la app no es multi tenant; null si lo es o si
     * aún no la registró.
     */
    private function empresaPrincipal(): ?Empresa
    {
        if (config('app.multi_tenant')) {
            return null;
        }

        $tenant = Tenant::principal();

        return $tenant ? Empresa::query()->where('tenant_id', $tenant->id)->first() : null;
    }
}

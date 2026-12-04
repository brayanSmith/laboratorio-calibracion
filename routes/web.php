<?php

use App\Http\Controllers\DashboardController;
use App\Http\Controllers\EmpresaController;
use App\Http\Controllers\ForcePasswordChangeController;
use App\Http\Controllers\IndicadoresDashboardController;
use App\Http\Controllers\ObjetivosDashboardController;
use App\Http\Controllers\ObjetivosMensualesDashboardController;
use App\Http\Controllers\Plataforma\AjustePlataformaController;
use App\Http\Controllers\Plataforma\DashboardController as PlataformaDashboardController;
use App\Http\Controllers\Plataforma\TenantController;
use App\Http\Controllers\Plataforma\TenantUserController;
use App\Http\Controllers\RecorridoController;
use App\Http\Controllers\RoleController;
use App\Http\Controllers\UsuarioController;
use App\Http\Controllers\VersionDocumentoController;
use App\Http\Middleware\EnsurePlatformAdmin;
use App\Http\Middleware\EnsureUserHasActiveTenant;
use App\Modules\Agenda\Http\Controllers\AgendaController;
use App\Modules\AlcancesMedicion\Http\Controllers\DetalleMedicionAlcanceController;
use App\Modules\AlcancesMedicion\Http\Controllers\MedicionAlcanceController;
use App\Modules\Calibraciones\Http\Controllers\CalibracionController;
use App\Modules\Calibraciones\Http\Controllers\ProcedimientoCalibracionController;
use App\Modules\Catalogos\Http\Controllers\AreaController;
use App\Modules\Catalogos\Http\Controllers\BahiaController;
use App\Modules\Catalogos\Http\Controllers\ClienteController;
use App\Modules\Catalogos\Http\Controllers\ClientePortalController;
use App\Modules\Catalogos\Http\Controllers\FabricanteController;
use App\Modules\Catalogos\Http\Controllers\NovedadController;
use App\Modules\Catalogos\Http\Controllers\TipoEquipoCheckListController;
use App\Modules\Catalogos\Http\Controllers\TipoEquipoController;
use App\Modules\Catalogos\Http\Controllers\TipoMagnitudController;
use App\Modules\Catalogos\Http\Controllers\UnidadMedidaController;
use App\Modules\Compras\Http\Controllers\CompraController;
use App\Modules\Despachos\Http\Controllers\DespachoController;
use App\Modules\Equipos\Http\Controllers\DocumentoEquipoController;
use App\Modules\Equipos\Http\Controllers\EquipoController;
use App\Modules\Equipos\Http\Controllers\EquipoEspecificacionTecnicaController;
use App\Modules\Equipos\Http\Controllers\EquipoHistoricoController;
use App\Modules\Equipos\Http\Controllers\EquipoProgramacionController;
use App\Modules\Importaciones\Http\Controllers\ImportacionController;
use App\Modules\Ingresos\Http\Controllers\IngresoController;
use App\Modules\Ingresos\Http\Controllers\NotificacionCorreoController;
use App\Modules\Ingresos\Http\Controllers\SeguimientoBahiasController;
use App\Modules\Ingresos\Http\Controllers\SeguimientoIngresoController;
use App\Modules\Inventario\Http\Controllers\EntradaItemController;
use App\Modules\Inventario\Http\Controllers\ItemController;
use App\Modules\Mantenimientos\Http\Controllers\ComentarioMantenimientoController;
use App\Modules\Mantenimientos\Http\Controllers\GaleriaMantenimientoController;
use App\Modules\Mantenimientos\Http\Controllers\ItemMantenimientoController;
use App\Modules\Mantenimientos\Http\Controllers\MantenimientoController;
use App\Modules\Mantenimientos\Http\Controllers\MantenimientoDefectoIdentificadoController;
use App\Modules\Objetivos\Http\Controllers\ObjetivoUserController;
use App\Modules\OrdenesTrabajo\Http\Controllers\OrdenTrabajoController;
use App\Modules\Portal\Http\Controllers\PortalAuthController;
use App\Modules\Portal\Http\Controllers\PortalCuentaController;
use App\Modules\Portal\Http\Controllers\PortalEquipoController;
use App\Modules\Portal\Http\Controllers\PortalRecorridoController;
use App\Modules\Portal\Http\Controllers\PortalRegistroController;
use App\Modules\Portal\Http\Controllers\PortalSeguimientoController;
use App\Modules\Portal\Http\Middleware\EnsureClientePuedeEntrar;
use App\Modules\Recordatorios\Http\Controllers\RecordatorioController;
use App\Modules\Recordatorios\Http\Controllers\RecordatorioPlantillaController;
use App\Modules\ServiciosTerceros\Http\Controllers\EmpresaTerceroController;
use App\Modules\ServiciosTerceros\Http\Controllers\ServicioTerceroController;
use Illuminate\Support\Facades\Route;

Route::inertia('/', 'welcome')->name('home');

// Portal de clientes: el cliente entra con su propio usuario (guard "cliente"), separado de
// la sesión y los permisos del laboratorio. Solo ve sus equipos y los de sus bahías.
Route::prefix('portal')->name('portal.')->group(function () {
    Route::middleware('guest:cliente')->group(function () {
        Route::get('login', [PortalAuthController::class, 'create'])->name('login');
        Route::post('login', [PortalAuthController::class, 'store'])->middleware('throttle:10,1')->name('login.store');
        Route::get('olvide', [PortalAuthController::class, 'olvide'])->name('olvide');
        Route::post('olvide', [PortalAuthController::class, 'recuperar'])->middleware('throttle:5,1')->name('olvide.store');
        Route::get('registro', [PortalRegistroController::class, 'create'])->name('registro');
        Route::post('registro', [PortalRegistroController::class, 'store'])->middleware('throttle:5,1')->name('registro.store');
        // Desde el enlace firmado del correo: el mismo enlace sirve para ver y enviar el formulario.
        Route::get('registro/{cliente}', [PortalRegistroController::class, 'edit'])->middleware('signed')->whereNumber('cliente')->name('registro.completar');
        Route::post('registro/{cliente}', [PortalRegistroController::class, 'update'])->middleware(['signed', 'throttle:10,1'])->whereNumber('cliente')->name('registro.guardar');
    });

    Route::middleware(['auth:cliente', EnsureClientePuedeEntrar::class])->group(function () {
        Route::redirect('/', '/portal/equipos')->name('inicio');
        Route::get('equipos', [PortalEquipoController::class, 'index'])->name('equipos.index');
        Route::get('equipos/{equipo}', [PortalEquipoController::class, 'show'])->whereNumber('equipo')->name('equipos.show');
        Route::get('seguimiento', PortalSeguimientoController::class)->name('seguimiento');
        Route::get('cuenta', [PortalCuentaController::class, 'show'])->name('cuenta');
        Route::put('cuenta/contrasena', [PortalCuentaController::class, 'update'])->name('cuenta.contrasena');
        Route::post('recorridos/{recorrido}', PortalRecorridoController::class)->name('recorridos.visto');
        Route::post('logout', [PortalAuthController::class, 'destroy'])->name('logout');
    });
});

// Pública: el cliente consulta sus equipos con el código del ingreso, sin iniciar sesión.
Route::get('seguimiento', SeguimientoIngresoController::class)
    ->middleware('throttle:seguimiento')
    ->name('seguimiento');
// Seguimiento por bahía: el cliente pide con su correo un enlace firmado para ver todas sus bahías.
Route::post('seguimiento/bahias/enlace', [SeguimientoBahiasController::class, 'enviarEnlace'])
    ->middleware('throttle:seguimiento-enlace')
    ->name('seguimiento.bahias.enlace');
Route::get('seguimiento/bahias/{tenant}/{correo}', [SeguimientoBahiasController::class, 'show'])
    ->whereNumber('tenant')
    ->middleware('throttle:seguimiento')
    ->name('seguimiento.bahias');
// Los PDF de los servicios terminados de un equipo del ingreso, para el cliente (sin sesión).
Route::middleware('throttle:seguimiento')->group(function () {
    Route::get('seguimiento/{codigo}/calibraciones/{calibracion}/certificado', [SeguimientoIngresoController::class, 'certificadoCalibracion'])
        ->whereNumber('calibracion')
        ->name('seguimiento.calibracion.certificado');
    Route::get('seguimiento/{codigo}/mantenimientos/{mantenimiento}/informe', [SeguimientoIngresoController::class, 'informeMantenimiento'])
        ->whereNumber('mantenimiento')
        ->name('seguimiento.mantenimiento.informe');
    Route::get('seguimiento/{codigo}/servicios-terceros/{servicio}/documento', [SeguimientoIngresoController::class, 'documentoServicioTercero'])
        ->whereNumber('servicio')
        ->name('seguimiento.servicio-tercero.documento');
});
// A donde lleva el QR de la etiqueta pegada en el equipo: enlace firmado y sin vencimiento.
Route::middleware(['signed', 'throttle:seguimiento'])->group(function () {
    Route::get('etiquetas/calibraciones/{calibracion}/certificado', [SeguimientoIngresoController::class, 'certificadoEtiqueta'])
        ->whereNumber('calibracion')
        ->name('etiqueta.calibracion.certificado');
    Route::get('etiquetas/mantenimientos/{mantenimiento}/informe', [SeguimientoIngresoController::class, 'informeEtiqueta'])
        ->whereNumber('mantenimiento')
        ->name('etiqueta.mantenimiento.informe');
    Route::get('etiquetas/servicios-terceros/{servicio}/documento', [SeguimientoIngresoController::class, 'documentoTerceroEtiqueta'])
        ->whereNumber('servicio')
        ->name('etiqueta.servicio-tercero.documento');
});

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::post('recorridos/{recorrido}', RecorridoController::class)->name('recorridos.visto');
    Route::get('dashboard/indicadores/tiempos-atencion', [IndicadoresDashboardController::class, 'tiemposAtencion'])->name('dashboard.indicadores.tiempos-atencion');
    Route::get('dashboard/indicadores/desempeno-tecnicos', [IndicadoresDashboardController::class, 'desempenoTecnicos'])->name('dashboard.indicadores.desempeno-tecnicos');
    Route::get('dashboard/indicadores/cumplimiento', [IndicadoresDashboardController::class, 'cumplimiento'])->name('dashboard.indicadores.cumplimiento');
    Route::get('dashboard/indicadores/cumplimiento/no-recibidos/{programacion}/traza', [IndicadoresDashboardController::class, 'trazaNoRecibido'])->name('dashboard.indicadores.cumplimiento.traza-no-recibido');
    Route::get('dashboard/objetivos/{modulo}', [ObjetivosDashboardController::class, 'index'])->name('dashboard.objetivos.index');
    Route::put('dashboard/objetivos/{modulo}', [ObjetivosDashboardController::class, 'store'])->name('dashboard.objetivos.store');
    Route::delete('dashboard/objetivos/{modulo}/{anio}', [ObjetivosDashboardController::class, 'destroy'])->whereNumber('anio')->name('dashboard.objetivos.destroy');
    Route::get('objetivos', [ObjetivoUserController::class, 'index'])->name('objetivos.index');
    Route::put('objetivos', [ObjetivoUserController::class, 'store'])->name('objetivos.store');
    Route::delete('objetivos/{usuario}/{anio}', [ObjetivoUserController::class, 'destroy'])
        ->whereNumber('anio')
        ->name('objetivos.destroy');
    Route::get('dashboard/objetivos-mensuales/{modulo}', [ObjetivosMensualesDashboardController::class, 'index'])->name('dashboard.objetivos-mensuales.index');
    Route::put('dashboard/objetivos-mensuales/{modulo}', [ObjetivosMensualesDashboardController::class, 'store'])->name('dashboard.objetivos-mensuales.store');
    Route::delete('dashboard/objetivos-mensuales/{modulo}/{anio}/{tipoEquipo}', [ObjetivosMensualesDashboardController::class, 'destroy'])->whereNumber(['anio', 'tipoEquipo'])->name('dashboard.objetivos-mensuales.destroy');

    Route::get('password-change', [ForcePasswordChangeController::class, 'edit'])->name('password-change.edit');
    Route::put('password-change', [ForcePasswordChangeController::class, 'update'])
        ->middleware('throttle:6,1')
        ->name('password-change.update');
});

Route::middleware(['auth', EnsureUserHasActiveTenant::class])->group(function () {
    Route::singleton('empresa', EmpresaController::class)
        ->creatable()
        ->destroyable()
        ->except(['create', 'edit']);

    Route::get('agenda/eventos', [AgendaController::class, 'eventos'])->name('agenda.eventos');

    Route::get('equipos/{equipo}/historial', [EquipoController::class, 'historial'])->name('equipos.historial');
    Route::patch('equipos/{equipo}/estado', [EquipoController::class, 'cambiarEstado'])->name('equipos.estado.update');
    Route::resource('equipos', EquipoController::class)->except(['create', 'edit']);

    Route::post('equipos/{equipo}/especificacion-tecnica', [EquipoEspecificacionTecnicaController::class, 'store'])->name('equipos.especificacion-tecnica.store');
    Route::get('equipo-programaciones/buscar', [EquipoProgramacionController::class, 'buscar'])->name('equipo-programaciones.buscar');
    Route::get('equipo-programaciones/equipos-disponibles', [EquipoProgramacionController::class, 'equiposDisponibles'])->name('equipo-programaciones.equipos-disponibles');
    Route::post('equipos/{equipo}/programaciones', [EquipoProgramacionController::class, 'store'])->name('equipos.programaciones.store');
    Route::delete('programaciones/{equipoProgramacion}', [EquipoProgramacionController::class, 'destroy'])->name('programaciones.destroy');
    Route::post('equipos/documentacion-modelo', [DocumentoEquipoController::class, 'storePorModelo'])->name('equipos.documentacion-modelo.store');
    Route::post('equipos/{equipo}/documentos', [DocumentoEquipoController::class, 'store'])->name('equipos.documentos.store');
    Route::get('documentos/buscar', [DocumentoEquipoController::class, 'buscar'])->name('documentos.buscar');
    Route::delete('documentos/{documentoEquipo}', [DocumentoEquipoController::class, 'destroy'])->name('documentos.destroy');
    Route::post('equipos/{equipo}/historicos', [EquipoHistoricoController::class, 'store'])->name('equipos.historicos.store');

    Route::get('importaciones/plantilla/{tipo}', [ImportacionController::class, 'plantilla'])->name('importaciones.plantilla');
    Route::post('importaciones/encabezados', [ImportacionController::class, 'encabezados'])->name('importaciones.encabezados');
    Route::get('importaciones/historial', [ImportacionController::class, 'historial'])->name('importaciones.historial');
    Route::get('importaciones/en-curso', [ImportacionController::class, 'enCurso'])->name('importaciones.en-curso');
    Route::post('importaciones/existentes', [ImportacionController::class, 'existentes'])->name('importaciones.existentes');
    Route::post('importaciones/faltantes', [ImportacionController::class, 'faltantes'])->name('importaciones.faltantes');
    Route::post('importaciones/adjuntos', [ImportacionController::class, 'adjuntos'])->name('importaciones.adjuntos');
    Route::post('importaciones', [ImportacionController::class, 'store'])->name('importaciones.store');
    Route::get('importaciones/{importacion}', [ImportacionController::class, 'show'])->name('importaciones.show');
    Route::patch('importaciones/{importacion}/leida', [ImportacionController::class, 'marcarLeida'])->name('importaciones.leida');

    Route::resource('ingresos', IngresoController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::patch('ingresos/{ingreso}/estado', [IngresoController::class, 'actualizarEstado'])->name('ingresos.estado.update');
    Route::post('ingresos/{ingreso}/correo', [IngresoController::class, 'reenviarCorreo'])->name('ingresos.correo.reenviar');
    Route::post('ingresos/{ingreso}/correo/todos', [IngresoController::class, 'enviarCorreoATodos'])->name('ingresos.correo.todos');
    Route::get('notificaciones/correos', [NotificacionCorreoController::class, 'index'])->name('notificaciones.correos');
    Route::patch('notificaciones/correos/leidas', [NotificacionCorreoController::class, 'marcarLeidas'])->name('notificaciones.correos.leidas');

    Route::get('orden-trabajos/opciones-agendar', [OrdenTrabajoController::class, 'opcionesAgendar'])->name('orden-trabajos.opciones-agendar');
    Route::get('orden-trabajos/equipos-listos', [OrdenTrabajoController::class, 'equiposListos'])->name('orden-trabajos.equipos-listos');
    Route::post('orden-trabajos', [OrdenTrabajoController::class, 'store'])->name('orden-trabajos.store');
    Route::get('orden-trabajos/equipos-listos-calibracion', [OrdenTrabajoController::class, 'equiposListosCalibracion'])->name('orden-trabajos.equipos-listos-calibracion');
    Route::post('orden-trabajos/calibraciones', [OrdenTrabajoController::class, 'storeCalibracion'])->name('orden-trabajos.store-calibracion');
    Route::get('orden-trabajos/despachos-listos', [OrdenTrabajoController::class, 'despachosListos'])->name('orden-trabajos.despachos-listos');
    Route::post('orden-trabajos/despachos', [OrdenTrabajoController::class, 'storeDespacho'])->name('orden-trabajos.store-despacho');

    // Sin "create": un mantenimiento solo se origina desde "Agendar Mantenimiento".
    Route::resource('mantenimientos', MantenimientoController::class)->only(['index', 'update', 'destroy']);

    // Sin "create": una calibración solo se origina desde "Agendar Calibraciones".
    Route::resource('calibraciones', CalibracionController::class)
        ->parameters(['calibraciones' => 'calibracion'])
        ->only(['index', 'update', 'destroy']);
    // Sin "create": un despacho solo se origina al finalizar una calibración.
    Route::post('despachos/{despacho}/reagendar', [DespachoController::class, 'reagendar'])->name('despachos.reagendar');
    Route::resource('despachos', DespachoController::class)->only(['index', 'update', 'destroy']);

    // Sin "create": un servicio de tercero solo se origina desde "Agendar Mantenimiento"/"Agendar Calibraciones".
    Route::resource('servicio-terceros', ServicioTerceroController::class)->only(['update', 'destroy']);
    Route::post('servicio-terceros/{servicio_tercero}/iniciar', [ServicioTerceroController::class, 'iniciar'])->name('servicio-terceros.iniciar');
    Route::post('servicio-terceros/{servicio_tercero}/codigos', [ServicioTerceroController::class, 'guardarCodigos'])->name('servicio-terceros.guardar-codigos');
    Route::post('servicio-terceros/{servicio_tercero}/finalizar', [ServicioTerceroController::class, 'finalizar'])->name('servicio-terceros.finalizar');
    Route::get('servicio-terceros/{servicio_tercero}/etiqueta', [ServicioTerceroController::class, 'etiqueta'])->name('servicio-terceros.etiqueta');

    Route::post('mantenimientos/{mantenimiento}/iniciar', [MantenimientoController::class, 'iniciar'])->name('mantenimientos.iniciar');
    Route::post('mantenimientos/{mantenimiento}/actualizar-stock', [MantenimientoController::class, 'actualizarStock'])->name('mantenimientos.actualizar-stock');
    Route::post('mantenimientos/{mantenimiento}/finalizar', [MantenimientoController::class, 'finalizar'])->name('mantenimientos.finalizar');
    Route::get('mantenimientos/{mantenimiento}/informe', [MantenimientoController::class, 'informe'])->name('mantenimientos.informe');
    Route::get('mantenimientos/{mantenimiento}/etiqueta', [MantenimientoController::class, 'etiqueta'])->name('mantenimientos.etiqueta');
    Route::post('mantenimientos/{mantenimiento}/informe/actualizar', [MantenimientoController::class, 'actualizarInforme'])->name('mantenimientos.actualizar-informe');
    Route::post('calibraciones/{calibracion}/iniciar', [CalibracionController::class, 'iniciar'])->name('calibraciones.iniciar');
    Route::post('calibraciones/{calibracion}/finalizar', [CalibracionController::class, 'finalizar'])->name('calibraciones.finalizar');
    Route::get('calibraciones/{calibracion}/certificado', [CalibracionController::class, 'certificado'])->name('calibraciones.certificado');
    Route::get('calibraciones/{calibracion}/etiqueta', [CalibracionController::class, 'etiqueta'])->name('calibraciones.etiqueta');
    Route::post('calibraciones/{calibracion}/certificado/actualizar', [CalibracionController::class, 'actualizarCertificado'])->name('calibraciones.actualizar-certificado');
    Route::get('versiones-documento/{versionDocumento}', [VersionDocumentoController::class, 'show'])->name('versiones-documento.show');

    // Borrado individual de lo registrado en la gestión de un mantenimiento (ver
    // GestionarMantenimientoModal): el checklist, un nuevo defecto/ítem usado/comentario/
    // foto se guardan todos junto con el mantenimiento en MantenimientoController::update().
    Route::delete('defectos/{defectoIdentificado}', [MantenimientoDefectoIdentificadoController::class, 'destroy'])->name('defectos.destroy');
    Route::delete('item-mantenimientos/{itemMantenimiento}', [ItemMantenimientoController::class, 'destroy'])->name('item-mantenimientos.destroy');
    Route::delete('comentarios/{comentarioMantenimiento}', [ComentarioMantenimientoController::class, 'destroy'])->name('comentarios.destroy');
    Route::delete('galeria/{galeriaMantenimiento}', [GaleriaMantenimientoController::class, 'destroy'])->name('galeria.destroy');

    Route::resource('clientes', ClienteController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::put('clientes/{cliente}/portal', [ClientePortalController::class, 'update'])->name('clientes.portal.update');

    Route::resource('areas', AreaController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::put('bahias/asignar-usuarios', [BahiaController::class, 'asignarUsuarios'])->name('bahias.asignar-usuarios');
    Route::put('bahias/asignar-clientes', [BahiaController::class, 'asignarClientes'])->name('bahias.asignar-clientes');
    Route::resource('bahias', BahiaController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::resource('fabricantes', FabricanteController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::resource('items', ItemController::class)->only(['index', 'store', 'update', 'destroy']);
    Route::get('items/{item}/movimientos', [ItemController::class, 'movimientos'])->name('items.movimientos');
    Route::post('items/{item}/entradas', [EntradaItemController::class, 'store'])->name('items.entradas.store');
    Route::patch('entradas-item/{entradaItem}/recibir', [EntradaItemController::class, 'recibir'])->name('entradas-item.recibir');

    Route::resource('compras', CompraController::class)->only(['index', 'store', 'update', 'destroy']);

    Route::resource('empresas-terceras', EmpresaTerceroController::class)
        ->parameters(['empresas-terceras' => 'empresaTercero'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::resource('tipos-equipo', TipoEquipoController::class)
        ->parameters(['tipos-equipo' => 'tipoEquipo'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::post('tipos-equipo/{tipoEquipo}/checklist', [TipoEquipoCheckListController::class, 'store'])->name('tipos-equipo.checklist.store');
    Route::put('checklist/{tipoEquipoCheckList}', [TipoEquipoCheckListController::class, 'update'])->name('checklist.update');
    Route::delete('checklist/{tipoEquipoCheckList}', [TipoEquipoCheckListController::class, 'destroy'])->name('checklist.destroy');

    Route::resource('procedimientos-calibracion', ProcedimientoCalibracionController::class)
        ->parameters(['procedimientos-calibracion' => 'procedimientoCalibracion'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::resource('alcances-medicion', MedicionAlcanceController::class)
        ->parameters(['alcances-medicion' => 'medicionAlcance'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::post('alcances-medicion/{medicionAlcance}/detalles', [DetalleMedicionAlcanceController::class, 'store'])->name('alcances-medicion.detalles.store');
    Route::put('detalles-alcance/{detalleMedicionAlcance}', [DetalleMedicionAlcanceController::class, 'update'])->name('detalles-alcance.update');
    Route::delete('detalles-alcance/{detalleMedicionAlcance}', [DetalleMedicionAlcanceController::class, 'destroy'])->name('detalles-alcance.destroy');

    Route::resource('novedades', NovedadController::class)
        ->parameters(['novedades' => 'novedad'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::resource('tipos-magnitud', TipoMagnitudController::class)
        ->parameters(['tipos-magnitud' => 'tipoMagnitud'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::resource('unidades-medida', UnidadMedidaController::class)
        ->parameters(['unidades-medida' => 'unidadMedida'])
        ->only(['index', 'store', 'update', 'destroy']);

    Route::get('recordatorio/vista-previa/{tipo}', [RecordatorioController::class, 'vistaPrevia'])->whereIn('tipo', ['cliente', 'bahia'])->name('recordatorio.vista-previa');
    Route::post('recordatorio/prueba/{tipo}', [RecordatorioController::class, 'enviarPrueba'])->whereIn('tipo', ['cliente', 'bahia'])->name('recordatorio.prueba');
    Route::post('recordatorio/imagenes', [RecordatorioController::class, 'subirImagen'])->name('recordatorio.imagenes');
    Route::put('recordatorio/plantillas/predeterminada/{tipo}', [RecordatorioPlantillaController::class, 'actualizarPredeterminada'])->whereIn('tipo', ['cliente', 'bahia'])->name('recordatorio.plantillas.predeterminada');
    Route::put('recordatorio/plantillas/en-uso/{tipo}', [RecordatorioPlantillaController::class, 'usar'])->whereIn('tipo', ['cliente', 'bahia'])->name('recordatorio.plantillas.usar');
    Route::resource('recordatorio/plantillas', RecordatorioPlantillaController::class)
        ->only(['store', 'update', 'destroy'])
        ->parameters(['plantillas' => 'plantilla'])
        ->whereNumber('plantilla')
        ->names('recordatorio.plantillas');
    Route::singleton('recordatorio', RecordatorioController::class)->only(['show', 'update']);

    Route::resource('roles', RoleController::class)->except(['create', 'show', 'edit']);

    Route::resource('usuarios', UsuarioController::class)
        ->parameters(['usuarios' => 'usuario'])
        ->only(['index', 'store', 'update']);
    Route::put('usuarios/{usuario}/password', [UsuarioController::class, 'resetPassword'])->name('usuarios.password');

    // Eliminar por lote los registros elegidos en la tabla de cada módulo (ver EliminaPorLote).
    foreach ([
        'equipos' => EquipoController::class,
        'ingresos' => IngresoController::class,
        'mantenimientos' => MantenimientoController::class,
        'calibraciones' => CalibracionController::class,
        'despachos' => DespachoController::class,
        'clientes' => ClienteController::class,
        'areas' => AreaController::class,
        'bahias' => BahiaController::class,
        'fabricantes' => FabricanteController::class,
        'items' => ItemController::class,
        'empresas-terceras' => EmpresaTerceroController::class,
        'tipos-equipo' => TipoEquipoController::class,
        'procedimientos-calibracion' => ProcedimientoCalibracionController::class,
        'alcances-medicion' => MedicionAlcanceController::class,
        'novedades' => NovedadController::class,
        'tipos-magnitud' => TipoMagnitudController::class,
        'unidades-medida' => UnidadMedidaController::class,
    ] as $recurso => $controlador) {
        Route::post("{$recurso}/eliminar-lote", [$controlador, 'destroyLote'])->name("{$recurso}.destroy-lote");
    }
});

Route::prefix('plataforma')
    ->name('plataforma.')
    ->middleware(['auth', EnsurePlatformAdmin::class])
    ->group(function () {
        Route::get('/', PlataformaDashboardController::class)->name('dashboard');

        Route::get('ajustes', [AjustePlataformaController::class, 'edit'])->name('ajustes.edit');
        Route::post('ajustes', [AjustePlataformaController::class, 'update'])->name('ajustes.update');

        Route::resource('tenants', TenantController::class)->except('create');

        Route::post('tenants/{tenant}/users', [TenantUserController::class, 'store'])->name('tenants.users.store');

        Route::scopeBindings()->group(function () {
            Route::put('tenants/{tenant}/users/{user}', [TenantUserController::class, 'update'])->name('tenants.users.update');
            Route::put('tenants/{tenant}/users/{user}/password', [TenantUserController::class, 'resetPassword'])->name('tenants.users.password');
        });
    });

require __DIR__.'/settings.php';

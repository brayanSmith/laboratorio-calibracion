<?php

use App\Enums\TenantPermission;
use App\Models\Tenant;
use App\Models\User;
use App\Modules\Calibraciones\Models\ProcedimientoCalibracion;
use App\Modules\Catalogos\Models\Area;
use App\Modules\Catalogos\Models\Bahia;
use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Catalogos\Models\Fabricante;
use App\Modules\Catalogos\Models\Novedad;
use App\Modules\Catalogos\Models\TipoEquipo;
use App\Modules\Catalogos\Models\TipoEquipoCheckList;
use App\Modules\Importaciones\Models\Importacion;
use App\Modules\Inventario\Models\EntradaItem;
use App\Modules\Inventario\Models\Item;
use App\Modules\Portal\Mail\AccesoPortalCliente;
use App\Modules\ServiciosTerceros\Models\EmpresaTercero;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    Storage::fake('local');

    $this->tenant = Tenant::factory()->create();
    $this->admin = User::factory()->forTenant($this->tenant)->create();
});

/**
 * Sube un CSV del tipo dado y lo importa con las columnas sugeridas (los encabezados del
 * CSV son las etiquetas de los campos). En las pruebas la cola es síncrona.
 *
 * @param  list<string>  $filas  la primera es la de encabezados
 * @param  array<string, mixed>  $opciones  datos extra para iniciar la importación (ej. reemplazar_existentes)
 */
function importarCsv(User $usuario, string $tipo, array $filas, array $opciones = []): Importacion
{
    $subido = test()->actingAs($usuario)
        ->post(route('importaciones.encabezados'), [
            'tipo' => $tipo,
            'archivo' => UploadedFile::fake()->createWithContent("{$tipo}.csv", implode("\n", $filas)),
        ])
        ->assertOk()
        ->assertJsonPath('tipo', $tipo);

    test()->actingAs($usuario)
        ->postJson(route('importaciones.store'), [
            'tipo' => $tipo,
            'archivo' => $subido->json('archivo'),
            'nombre_original' => "{$tipo}.csv",
            'mapeo' => $subido->json('sugerencias'),
            ...$opciones,
        ])
        ->assertCreated();

    return Importacion::latest('id')->firstOrFail();
}

test('la plantilla de cada tipo se importa sin errores', function (string $tipo, string $modelo) {
    // Las bahías y el checklist dependen de un catálogo que ya debe existir (el de la fila de ejemplo).
    match ($tipo) {
        'bahias' => crearArea($this->tenant, 'Planta principal'),
        'checklist-mantenimiento' => crearTipoEquipo($this->tenant, 'Manómetro'),
        default => null,
    };

    $respuesta = $this->actingAs($this->admin)
        ->get(route('importaciones.plantilla', $tipo))
        ->assertOk()
        ->assertDownload("plantilla-importacion-{$tipo}.csv");

    $ruta = $respuesta->baseResponse->getFile()->getPathname();

    $subido = $this->actingAs($this->admin)
        ->post(route('importaciones.encabezados'), [
            'tipo' => $tipo,
            'archivo' => new UploadedFile($ruta, 'plantilla.csv', 'text/csv', test: true),
        ])
        ->assertOk();

    expect(array_filter($subido->json('sugerencias'), fn (?int $indice): bool => $indice === null))->toBe([]);

    $this->actingAs($this->admin)
        ->postJson(route('importaciones.store'), [
            'tipo' => $tipo,
            'archivo' => $subido->json('archivo'),
            'nombre_original' => 'plantilla.csv',
            'mapeo' => $subido->json('sugerencias'),
        ])
        ->assertCreated();

    expect(Importacion::sole())
        ->tipo->value->toBe($tipo)
        ->filas_creadas->toBe(1)
        ->errores->toBe([])
        ->and($modelo::where('tenant_id', $this->tenant->id)->count())->toBe(1);
})->with([
    'ítems' => ['items', Item::class],
    'clientes' => ['clientes', Cliente::class],
    'fabricantes' => ['fabricantes', Fabricante::class],
    'procedimientos de calibración' => ['procedimientos-calibracion', ProcedimientoCalibracion::class],
    'novedades' => ['novedades', Novedad::class],
    'áreas' => ['areas', Area::class],
    'bahías' => ['bahias', Bahia::class],
    'empresas terceras' => ['empresas-terceras', EmpresaTercero::class],
    'tipos de equipo' => ['tipos-equipo', TipoEquipo::class],
    'checklist de mantenimiento' => ['checklist-mantenimiento', TipoEquipoCheckList::class],
]);

test('importa bahias solo en areas existentes y sin repetir el nombre dentro del area', function () {
    $norte = crearArea($this->tenant, 'Planta Norte');
    crearArea($this->tenant, 'Planta Sur');
    Bahia::factory()->for($norte)->create(['nombre' => 'Bahía 1']);

    $importacion = importarCsv($this->admin, 'bahias', [
        'Área,Nombre',
        'planta sur,Bahía 1',
        'Planta Norte,bahia 1',
        'Planta Este,Bahía 1',
    ]);

    expect($importacion->filas_creadas)->toBe(1)
        ->and(Bahia::where('nombre', 'Bahía 1')->count())->toBe(2)
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'El área Planta Norte ya tiene una bahía llamada bahia 1.',
            'No existe el área Planta Este; créala o impórtala primero.',
        ]);
});

test('importa asignaciones de usuarios a bahias, buscando la bahia por su area y sin quitar las existentes', function () {
    $norte = crearArea($this->tenant, 'Planta Norte');
    $sur = crearArea($this->tenant, 'Planta Sur');
    $bahiaNorte = Bahia::factory()->for($norte)->create(['nombre' => 'Bahía 1']);
    $bahiaSur = Bahia::factory()->for($sur)->create(['nombre' => 'Bahía 1']);
    $ana = User::factory()->forTenant($this->tenant)->create(['email' => 'ana@lab.test']);
    $luis = User::factory()->forTenant($this->tenant)->create(['email' => 'luis@lab.test']);
    $bahiaNorte->usuarios()->attach($luis);
    User::factory()->forTenant(Tenant::factory()->create())->create(['email' => 'ajeno@lab.test']);

    $importacion = importarCsv($this->admin, 'bahia-usuarios', [
        'Área,Bahía,Correo del usuario',
        'planta norte,bahia 1,ANA@lab.test',
        'Planta Sur,Bahía 1,ana@lab.test',
        'Planta Sur,Bahía 1,luis@lab.test',
        'Planta Norte,Bahía 1,luis@lab.test',
        'Planta Sur,Bahía 1,ana@lab.test',
        'Planta Sur,Bahía 9,ana@lab.test',
        'Planta Este,Bahía 1,ana@lab.test',
        'Planta Sur,Bahía 1,ajeno@lab.test',
    ]);

    expect($importacion->filas_creadas)->toBe(3)
        ->and($bahiaNorte->usuarios()->pluck('users.id')->sort()->values()->all())->toBe(collect([$ana->id, $luis->id])->sort()->values()->all())
        ->and($bahiaSur->usuarios()->pluck('users.id')->sort()->values()->all())->toBe(collect([$ana->id, $luis->id])->sort()->values()->all())
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'El usuario luis@lab.test ya está asignado a la bahía Bahía 1.',
            'El usuario ana@lab.test ya está asignado a la bahía Bahía 1.',
            'El área Planta Sur no tiene una bahía llamada Bahía 9.',
            'No existe el área Planta Este; créala o impórtala primero.',
            'No existe un usuario con el correo ajeno@lab.test.',
        ]);
});

test('importar usuarios de bahias requiere su propio permiso de importacion', function () {
    $usuario = usuarioConPermisos($this->tenant, [TenantPermission::ImportarBahias, TenantPermission::BahiasAsignarUsuarios]);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'bahia-usuarios'))->assertForbidden();

    $usuario->givePermissionTo(TenantPermission::ImportarBahiaUsuarios->value);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'bahia-usuarios'))->assertOk();
});

test('importa el checklist en tipos de equipo existentes y sin repetir sus puntos', function () {
    $manometro = crearTipoEquipo($this->tenant, 'Manómetro');
    crearTipoEquipo($this->tenant, 'Termómetro');
    TipoEquipoCheckList::create(['tipo_equipo_id' => $manometro->id, 'nombre' => 'Limpieza', 'tenant_id' => $this->tenant->id]);

    $importacion = importarCsv($this->admin, 'checklist-mantenimiento', [
        'Tipo de equipo,Punto del checklist',
        'MANOMETRO,Revisar carátula',
        'Termómetro,Limpieza',
        'Manómetro,limpieza',
        'Balanza,Calibrar',
    ]);

    expect($importacion->filas_creadas)->toBe(2)
        ->and($manometro->tipoEquipoCheckList()->pluck('nombre')->sort()->values()->all())->toBe(['Limpieza', 'Revisar carátula'])
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'El tipo de equipo Manómetro ya tiene en su checklist: limpieza.',
            'No existe el tipo de equipo Balanza; créalo o impórtalo primero.',
        ]);
});

test('importa tipos de equipo con mantenimiento A por defecto y empresas terceras sin repetir el NIT', function () {
    $tipos = importarCsv($this->admin, 'tipos-equipo', [
        'Nombre,Tipo de mantenimiento',
        'Manómetro,',
        'Balanza,b',
        'Termómetro,C',
    ]);

    expect($tipos->filas_creadas)->toBe(2)
        ->and(TipoEquipo::where('nombre', 'Manómetro')->sole()->tipo_mantenimiento)->toBe('A')
        ->and(TipoEquipo::where('nombre', 'Balanza')->sole()->tipo_mantenimiento)->toBe('B')
        ->and($tipos->errores[0]['mensaje'])->toBe('El tipo de mantenimiento debe ser A o B.');

    $empresas = importarCsv($this->admin, 'empresas-terceras', [
        'Nombre,NIT',
        'Calibraciones SAS,900555666',
        'Otra con el mismo NIT,900555666',
    ]);

    expect($empresas->filas_creadas)->toBe(1)
        ->and($empresas->errores[0]['mensaje'])->toBe('Ya existe un laboratorio tercero con el número de documento 900555666.');
});

test('cada tipo se importa con su propio permiso de importacion, no con el de crear', function () {
    $usuario = usuarioConPermisos($this->tenant, [TenantPermission::TiposEquipoCrear, TenantPermission::TiposEquipoChecklist]);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'tipos-equipo'))->assertForbidden();
    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'checklist-mantenimiento'))->assertForbidden();

    $usuario->givePermissionTo(TenantPermission::ImportarChecklistMantenimiento->value);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'checklist-mantenimiento'))->assertOk();
    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'tipos-equipo'))->assertForbidden();
});

test('importa ítems con el precio en formato de excel y omite los códigos repetidos', function () {
    Item::create(['codigo' => 'REP-1', 'nombre' => 'Existente', 'tenant_id' => $this->tenant->id]);

    $importacion = importarCsv($this->admin, 'items', [
        'Código;Nombre;Precio unitario',
        'REP-2;Empaque;1.250,50',
        'REP-1;Ya existe;10',
        'REP-2;Repetido en el archivo;10',
    ]);

    expect($importacion->filas_creadas)->toBe(1)
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'Ya existe un ítem con el código REP-1.',
            'Ya existe un ítem con el código REP-2.',
        ])
        ->and((float) Item::where('codigo', 'REP-2')->sole()->precio_unitario)->toBe(1250.5);
});

test('importa ítems con fabricante, numero de parte y su cantidad como stock inicial', function () {
    $importacion = importarCsv($this->admin, 'items', [
        'Código;Nombre;Fabricante;N/P (número de parte);Precio unitario;Cantidad;Código de compra',
        'REP-1;Empaque;Parker;NP-12;1.000,50;12,5;OC-77',
        'REP-2;Sin stock;;;;;',
        'REP-3;Cantidad inválida;;;;0;',
    ]);

    $conStock = Item::where('codigo', 'REP-1')->conMovimientos()->sole();
    $entrada = $conStock->entradas()->sole();

    expect($importacion->filas_creadas)->toBe(2)
        ->and(array_column($importacion->errores, 'fila'))->toBe([4])
        ->and($conStock->fabricante)->toBe('Parker')
        ->and($conStock->numero_parte)->toBe('NP-12')
        ->and($conStock->stock)->toBe(12.5)
        ->and($entrada->recibido)->toBeTrue()
        ->and($entrada->codigo_compra)->toBe('OC-77')
        ->and((float) $entrada->precio_total)->toBe(12506.25)
        ->and(Item::where('codigo', 'REP-2')->sole()->entradas()->exists())->toBeFalse()
        ->and(Item::where('codigo', 'REP-3')->exists())->toBeFalse();
});

test('antes de importar ítems avisa cuáles códigos ya existen en el tenant', function () {
    Item::factory()->create(['codigo' => 'REP-1', 'tenant_id' => $this->tenant->id]);
    Item::factory()->create(['codigo' => 'REP-2']);

    $subido = $this->actingAs($this->admin)
        ->post(route('importaciones.encabezados'), [
            'tipo' => 'items',
            'archivo' => UploadedFile::fake()->createWithContent('items.csv', "Código;Nombre\nREP-1;Uno\nREP-2;Otro tenant\nREP-3;Nuevo"),
        ])
        ->assertJsonPath('campo_existente', 'codigo');

    $this->actingAs($this->admin)
        ->postJson(route('importaciones.existentes'), [
            'tipo' => 'items',
            'archivo' => $subido->json('archivo'),
            'nombre_original' => 'items.csv',
            'mapeo' => $subido->json('sugerencias'),
        ])
        ->assertOk()
        ->assertExactJson(['existentes' => ['REP-1'], 'total' => 1]);
});

test('al reemplazar ítems existentes actualiza sus datos sin borrar los vacíos ni duplicar el stock inicial', function () {
    $item = Item::factory()->create([
        'codigo' => 'REP-1',
        'nombre' => 'Viejo',
        'ubicacion' => 'Estante A',
        'precio_unitario' => 100,
        'tenant_id' => $this->tenant->id,
    ]);
    $filas = [
        'Código;Nombre;Fabricante;Ubicación;Precio unitario;Cantidad;Código de compra',
        'REP-1;Nuevo nombre;Parker;;200;5;OC-1',
        'REP-2;Nuevo ítem;;;;3;',
    ];

    importarCsv($this->admin, 'items', $filas, ['reemplazar_existentes' => true]);
    // Solo se actualiza la cantidad: lo que no viene en el archivo conserva lo guardado; un ítem nuevo sí exige nombre.
    $importacion = importarCsv($this->admin, 'items', ['Código;Cantidad', 'REP-1;8', 'REP-9;3'], ['reemplazar_existentes' => true]);

    $item = Item::conMovimientos()->findOrFail($item->id);
    $entrada = $item->entradas()->sole();

    expect($importacion->filas_creadas)->toBe(0)
        ->and($importacion->filas_actualizadas)->toBe(1)
        ->and(array_column($importacion->errores, 'fila'))->toBe([3])
        ->and(Item::where('codigo', 'REP-9')->exists())->toBeFalse()
        ->and($item->nombre)->toBe('Nuevo nombre')
        ->and($item->fabricante)->toBe('Parker')
        ->and($item->ubicacion)->toBe('Estante A')
        ->and($item->precio_unitario)->toBe('200.00')
        ->and($item->stock)->toBe(8.0)
        ->and($entrada->codigo_compra)->toBe('OC-1')
        ->and((float) $entrada->precio_total)->toBe(1600.0)
        ->and(Item::where('codigo', 'REP-2')->exists())->toBeTrue();
});

test('al omitir ítems existentes no los modifica y reporta las filas repetidas', function () {
    Item::factory()->create(['codigo' => 'REP-1', 'nombre' => 'Viejo', 'tenant_id' => $this->tenant->id]);

    $importacion = importarCsv($this->admin, 'items', [
        'Código;Nombre;Cantidad',
        'REP-1;Nuevo nombre;5',
    ], ['reemplazar_existentes' => false]);

    expect($importacion->filas_actualizadas)->toBe(0)
        ->and(array_column($importacion->errores, 'mensaje'))->toBe(['Ya existe un ítem con el código REP-1.'])
        ->and(Item::where('codigo', 'REP-1')->sole()->nombre)->toBe('Viejo')
        ->and(EntradaItem::count())->toBe(0);
});

test('solo los tipos que identifican registros existentes aceptan reemplazarlos', function () {
    $subido = $this->actingAs($this->admin)
        ->post(route('importaciones.encabezados'), [
            'tipo' => 'areas',
            'archivo' => UploadedFile::fake()->createWithContent('areas.csv', "Nombre\nNorte"),
        ])
        ->assertJsonPath('campo_existente', null);

    $this->actingAs($this->admin)
        ->postJson(route('importaciones.store'), [
            'tipo' => 'areas',
            'archivo' => $subido->json('archivo'),
            'nombre_original' => 'areas.csv',
            'mapeo' => $subido->json('sugerencias'),
            'reemplazar_existentes' => true,
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors('reemplazar_existentes');
});

test('importa clientes aceptando el nombre del tipo de documento y codigo SAP por defecto', function () {
    $importacion = importarCsv($this->admin, 'clientes', [
        'Nombre,Tipo de documento,Número de documento,Correo electrónico',
        'Ana Pérez,Carnet de extranjería,1010,ana@correo.test',
        'ACME,,900111222,acme@correo.test',
        'Repetido,SAP,900111222,otro@correo.test',
        'Sin correo válido,DNI,2020,no-es-correo',
        'Documento raro,RUT,3030,raro@correo.test',
    ]);

    expect($importacion->filas_creadas)->toBe(2)
        ->and(Cliente::where('numero_documento', '1010')->sole()->tipo_documento->value)->toBe('CE')
        ->and(Cliente::where('numero_documento', '900111222')->sole()->tipo_documento->value)->toBe('SAP')
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'Ya existe un cliente con el documento 900111222.',
            'El campo Correo electrónico no es un correo válido.',
            'El tipo de documento debe ser DNI, SAP o CE.',
        ]);
});

test('importa clientes con acceso al portal y les envia sus datos por correo', function () {
    Mail::fake();
    Cliente::factory()->for(Tenant::factory()->create())->create(['portal_usuario' => 'tomado']);

    $importacion = importarCsv($this->admin, 'clientes', [
        'Nombre,Número de documento,Correo electrónico,Acceso al portal,Usuario del portal,Contraseña del portal',
        'ACME,100,Compras+ACME@correo.test,Sí,,',
        'Beta,200,beta@correo.test,si,BETA.Compras,Clave-1234',
        'Gamma,300,gamma@correo.test,No,,',
        'Delta,400,delta@correo.test,Quizás,,',
        'Épsilon,500,epsilon@correo.test,Sí,tomado,',
    ]);

    $acme = Cliente::where('numero_documento', '100')->sole();
    $beta = Cliente::where('numero_documento', '200')->sole();

    expect($importacion->filas_creadas)->toBe(3)
        ->and($acme->portal_activo)->toBeTrue()
        ->and($acme->portal_usuario)->toBe('comprasacme@correo.test')
        ->and($acme->portal_password)->not->toBeNull()
        ->and($beta->portal_usuario)->toBe('beta.compras')
        ->and(Hash::check('Clave-1234', $beta->portal_password))->toBeTrue()
        ->and(Cliente::where('numero_documento', '300')->sole()->portal_activo)->toBeFalse()
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'El acceso al portal debe ser Sí o No.',
            'El usuario del portal tomado ya lo tiene otro cliente.',
        ]);

    Mail::assertSentCount(2);
    Mail::assertSent(AccesoPortalCliente::class, fn (AccesoPortalCliente $correo): bool => $correo->cliente->is($acme)
        && Hash::check($correo->contrasena, $acme->portal_password));
    Mail::assertSent(AccesoPortalCliente::class, fn (AccesoPortalCliente $correo): bool => $correo->cliente->is($beta)
        && $correo->contrasena === 'Clave-1234');
});

test('al reemplazar clientes existentes se les da o quita el acceso al portal sin tocar sus otros datos', function () {
    Mail::fake();
    $sinAcceso = Cliente::factory()->for($this->tenant)->create(['numero_documento' => '100', 'nombre' => 'ACME', 'email' => 'acme@correo.test']);
    $conAcceso = Cliente::factory()->for($this->tenant)->create([
        'numero_documento' => '200',
        'portal_usuario' => 'beta',
        'portal_password' => 'secreto123',
        'portal_activo' => true,
    ]);
    $clave = $conAcceso->portal_password;

    $importacion = importarCsv($this->admin, 'clientes', [
        'Número de documento,Acceso al portal',
        '100,Sí',
        '200,No',
    ], ['reemplazar_existentes' => true]);

    $sinAcceso->refresh();
    $conAcceso->refresh();

    expect($importacion->filas_actualizadas)->toBe(2)
        ->and($importacion->errores)->toBe([])
        ->and($sinAcceso->nombre)->toBe('ACME')
        ->and($sinAcceso->portal_activo)->toBeTrue()
        ->and($sinAcceso->portal_usuario)->toBe('acme@correo.test')
        ->and($conAcceso->portal_activo)->toBeFalse()
        ->and($conAcceso->portal_usuario)->toBe('beta')
        ->and($conAcceso->portal_password)->toBe($clave);

    Mail::assertSent(AccesoPortalCliente::class, fn (AccesoPortalCliente $correo): bool => $correo->cliente->is($sinAcceso));
    Mail::assertSentCount(1);
});

test('importa novedades: la categoria acepta tildes y el nombre solo se repite en otra categoria', function () {
    Novedad::create(['nombre' => 'Llegó sin accesorios', 'categoria' => 'INGRESO', 'tenant_id' => $this->tenant->id]);

    $importacion = importarCsv($this->admin, 'novedades', [
        'Categoría,Nombre',
        'Calibración,Llegó sin accesorios',
        'ingreso,llego SIN accesorios',
        'Bodega,Otra',
    ]);

    expect($importacion->filas_creadas)->toBe(1)
        ->and(Novedad::where('categoria', 'CALIBRACION')->sole()->nombre)->toBe('Llegó sin accesorios')
        ->and(array_column($importacion->errores, 'mensaje'))->toBe([
            'Ya existe una novedad llamada llego SIN accesorios en la categoría INGRESO.',
            'La categoría debe ser INGRESO, MANTENIMIENTO, CALIBRACION o SALIDA.',
        ]);
});

test('omite los nombres que ya existen en el tenant sin importar mayusculas ni tildes', function () {
    Fabricante::create(['nombre' => 'Würth', 'tenant_id' => $this->tenant->id]);
    Fabricante::create(['nombre' => 'Fluke', 'tenant_id' => Tenant::factory()->create()->id]);

    $importacion = importarCsv($this->admin, 'fabricantes', [
        'Nombre',
        'WURTH',
        'Fluke',
        ' fluke ',
    ]);

    expect($importacion->filas_creadas)->toBe(1)
        ->and(Fabricante::where('tenant_id', $this->tenant->id)->pluck('nombre')->sort()->values()->all())->toBe(['Fluke', 'Würth'])
        ->and(array_column($importacion->errores, 'fila'))->toBe([2, 4]);
});

test('solo se puede importar lo que el usuario tiene permitido importar', function () {
    $usuario = usuarioConPermisos($this->tenant, [TenantPermission::ImportarFabricantes]);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'fabricantes'))->assertOk();
    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'clientes'))->assertForbidden();

    $this->actingAs($usuario)
        ->post(route('importaciones.encabezados'), [
            'tipo' => 'clientes',
            'archivo' => UploadedFile::fake()->createWithContent('clientes.csv', "Nombre\nACME"),
        ])
        ->assertForbidden();

    $this->actingAs($usuario)
        ->postJson(route('importaciones.store'), [
            'tipo' => 'clientes',
            'archivo' => str_repeat('a', 40).'.csv',
            'nombre_original' => 'clientes.csv',
            'mapeo' => ['nombre' => 0],
        ])
        ->assertForbidden();

    expect(importarCsv($usuario, 'fabricantes', ['Nombre', 'Fluke'])->filas_creadas)->toBe(1);
});

test('rechaza un tipo de importacion que no existe', function () {
    $this->actingAs($this->admin)
        ->postJson(route('importaciones.encabezados'), [
            'tipo' => 'usuarios',
            'archivo' => UploadedFile::fake()->createWithContent('usuarios.csv', "Nombre\nAna"),
        ])
        ->assertJsonValidationErrors('tipo');

    $this->actingAs($this->admin)->get(route('importaciones.plantilla', 'usuarios'))->assertNotFound();
});

test('el historial y el aviso de sin leer incluyen las importaciones de todos los tipos', function () {
    importarCsv($this->admin, 'fabricantes', ['Nombre', 'Fluke']);
    importarCsv($this->admin, 'procedimientos-calibracion', ['Nombre', 'Comparación directa']);

    $this->actingAs($this->admin)
        ->getJson(route('importaciones.historial'))
        ->assertOk()
        ->assertJsonCount(2, 'importaciones')
        ->assertJsonPath('importaciones.0.tipo_etiqueta', 'Procedimientos de calibración')
        ->assertJsonPath('importaciones.1.tipo_etiqueta', 'Fabricantes');

    $this->actingAs($this->admin)
        ->get(route('dashboard'))
        ->assertInertia(fn ($page) => $page->where('importacionesSinLeer', 2));
});

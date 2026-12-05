<?php

use App\Enums\EstadoCompra;
use App\Enums\TenantPermission;
use App\Models\Tenant;
use App\Models\User;
use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use App\Modules\Importaciones\Models\Importacion;
use App\Modules\Inventario\Models\EntradaItem;
use App\Modules\Inventario\Models\Item;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

/** Encabezados del archivo de compras, como los exporta el sistema de compras. */
const ENCABEZADOS_COMPRAS = 'Solped;Posición (ítem);Material;Cantidad solicitada;Cantidad recibida;Fecha liberación Solped;Número OC;Fecha liberación OC;Fecha estimada entrega;Fecha recepción;Nota ingreso;Código solicitante';

beforeEach(function () {
    Storage::fake('local');

    $this->tenant = Tenant::factory()->create();
    $this->admin = User::factory()->forTenant($this->tenant)->create();
    $this->item = Item::factory()->for($this->tenant)->create(['codigo' => 'MAT-1', 'precio_unitario' => 20]);
    $this->compra = Compra::factory()->for($this->tenant)->create(['solped' => '1001', 'cod_solicitante' => 'SOL-A']);
    $this->detalle = DetalleCompra::factory()->for($this->compra)->create([
        'item_id' => $this->item->id,
        'indice' => 10,
        'cantidad_solicitada' => 10,
    ]);
});

/**
 * Sube el CSV de compras (encabezados + filas) y devuelve lo necesario para consultar los
 * faltantes o iniciar la importación con las columnas sugeridas.
 *
 * @param  list<string>  $filas
 * @return array{tipo: string, archivo: string, nombre_original: string, mapeo: array<string, int|null>}
 */
function subirCsvCompras(User $usuario, array $filas): array
{
    $subido = test()->actingAs($usuario)
        ->post(route('importaciones.encabezados'), [
            'tipo' => 'compras',
            'archivo' => UploadedFile::fake()->createWithContent('compras.csv', implode("\n", [ENCABEZADOS_COMPRAS, ...$filas])),
        ])
        ->assertOk()
        ->assertJsonPath('avisa_faltantes', true);

    return [
        'tipo' => 'compras',
        'archivo' => $subido->json('archivo'),
        'nombre_original' => 'compras.csv',
        'mapeo' => $subido->json('sugerencias'),
    ];
}

/**
 * Importa el CSV de compras; en las pruebas la cola es síncrona.
 *
 * @param  list<string>  $filas
 */
function importarCompras(User $usuario, array $filas, bool $crearFaltantes = false): Importacion
{
    test()->actingAs($usuario)
        ->postJson(route('importaciones.store'), [...subirCsvCompras($usuario, $filas), 'crear_faltantes' => $crearFaltantes])
        ->assertCreated();

    return Importacion::latest('id')->firstOrFail();
}

test('relaciona solas todas las columnas del formato de compras', function () {
    $datos = subirCsvCompras($this->admin, ['1001;10;MAT-1;10;;;;;;;;']);

    expect(array_filter($datos['mapeo'], fn (?int $indice): bool => $indice === null))->toBe([]);
});

test('relaciona solas las columnas abreviadas del reporte del sistema de compras', function () {
    $encabezados = ['SolPed', 'Material', 'Descripció', 'Cant.Solic', 'Cant.Atend', 'Fec.Lib.So', 'Numero OC', 'Fec.Lib.OC', 'Fecha Esti', 'F.Recepcio', 'Nota Ingre', 'Solicitante'];

    $mapeo = $this->actingAs($this->admin)
        ->post(route('importaciones.encabezados'), [
            'tipo' => 'compras',
            'archivo' => UploadedFile::fake()->createWithContent('compras.csv', implode(';', $encabezados)."\n1001;MAT-1;Repuesto;10;;;;;;;;SOL-A"),
        ])
        ->assertOk()
        ->json('sugerencias');

    expect($mapeo)->toBe([
        'solped' => 0,
        'posicion' => null,
        'material' => 1,
        'cantidad_solicitada' => 3,
        'cantidad_recibida' => 4,
        'fecha_liberacion_solped' => 5,
        'numero_oc' => 6,
        'fecha_liberacion_oc' => 7,
        'fecha_estimada_entrega' => 8,
        'fecha_recepcion' => 9,
        'nota_ingreso' => 10,
        'cod_solicitante' => 11,
    ]);
});

test('antes de importar avisa las compras que no existen por solped y material', function () {
    Item::factory()->for($this->tenant)->create(['codigo' => 'MAT-2']);

    $this->actingAs($this->admin)
        ->postJson(route('importaciones.faltantes'), subirCsvCompras($this->admin, [
            '1001;10;MAT-1;10;;;;;;;;',
            '1001;20;MAT-2;5;;;;;;;;',
            '2002;10;MAT-1;5;;;;;;;;',
            '2002;10;MAT-1;5;;;;;;;;',
        ]))
        ->assertOk()
        ->assertExactJson([
            'faltantes' => ['Solped 1001 · Material MAT-2', 'Solped 2002 · Material MAT-1'],
            'total' => 2,
        ]);
});

test('actualiza el item de la compra existente y lo recibido entra al stock', function () {
    $importacion = importarCompras($this->admin, [
        '1001;10;MAT-1;10;4;01/11/2026;OC-9;05/11/2026;20/11/2026;18/11/2026;NI-5;',
    ]);

    $detalle = $this->detalle->refresh();

    expect($importacion)
        ->filas_creadas->toBe(0)
        ->filas_actualizadas->toBe(1)
        ->errores->toBe([])
        ->and($this->compra->refresh())
        ->numero_oc->toBe('OC-9')
        ->nota_ingreso->toBe('NI-5')
        ->cod_solicitante->toBe('SOL-A')
        ->estado_compra->toBe(EstadoCompra::EntregaParcial)
        ->and($detalle)
        ->cantidad_recibida->toBe('4.00')
        ->nota_ingreso->toBe('NI-5')
        ->fecha_recepcion->toDateString()->toBe('2026-11-18')
        ->and(EntradaItem::sole())
        ->detalle_compra_id->toBe($detalle->id)
        ->cantidad->toBe('4.00');
});

test('la OC de cada fila queda en su item y la compra conserva la suya', function () {
    $otroItem = Item::factory()->for($this->tenant)->create(['codigo' => 'MAT-2']);
    DetalleCompra::factory()->for($this->compra)->create(['item_id' => $otroItem->id, 'indice' => 20, 'cantidad_solicitada' => 5]);

    $importacion = importarCompras($this->admin, [
        '1001;10;MAT-1;10;;01/11/2026;OC-9;05/11/2026;;;;',
        '1001;20;MAT-2;5;;01/11/2026;OC-10;07/11/2026;;;;',
    ]);

    $detalles = $this->compra->detalles()->get();

    expect($importacion->errores)->toBe([])
        ->and($this->compra->refresh()->numero_oc)->toBe('OC-9')
        ->and($detalles->pluck('numero_oc')->all())->toBe(['OC-9', 'OC-10'])
        ->and($detalles->last()->fecha_liberacion_oc->toDateString())->toBe('2026-11-07');
});

test('las cantidades con punto de miles se importan completas', function () {
    $importacion = importarCompras($this->admin, [
        '1001;10;MAT-1;3.000;3.000;01/11/2026;OC-9;05/11/2026;20/11/2026;18/11/2026;NI-5;',
    ]);

    expect($importacion->errores)->toBe([])
        ->and($this->detalle->refresh())
        ->cantidad_solicitada->toBe('3000.00')
        ->cantidad_recibida->toBe('3000.00');
});

test('lo que la fila trae vacio conserva lo guardado', function () {
    $this->compra->update(['fecha_liberacion_solped' => '2026-11-01', 'numero_oc' => 'OC-1']);
    $this->detalle->update(['fecha_estimada_entrega' => '2026-11-30']);

    importarCompras($this->admin, ['1001;;MAT-1;;;;;;;;;']);

    expect($this->compra->refresh())
        ->numero_oc->toBe('OC-1')
        ->fecha_liberacion_solped->toDateString()->toBe('2026-11-01')
        ->and($this->detalle->refresh())
        ->cantidad_solicitada->toBe('10.00')
        ->fecha_estimada_entrega->toDateString()->toBe('2026-11-30');
});

test('una cantidad recibida de 0 sin nota de ingreso ni fecha de recepcion es un item aun no recibido', function () {
    $importacion = importarCompras($this->admin, [
        '1001;10;MAT-1;10;0;01/11/2026;OC-9;05/11/2026;;;;',
    ]);

    expect($importacion->errores)->toBe([])
        ->and($this->detalle->refresh())
        ->cantidad_recibida->toBeNull()
        ->estado_item->toBe(EstadoCompra::EntregaPendiente)
        ->and(EntradaItem::count())->toBe(0);
});

test('una cantidad recibida de 0 con fecha de recepcion se reporta', function () {
    $importacion = importarCompras($this->admin, [
        '1001;10;MAT-1;10;0;01/11/2026;OC-9;05/11/2026;;18/11/2026;NI-5;',
    ]);

    expect($importacion->filas_con_error)->toBe(1)
        ->and($importacion->errores[0]['mensaje'])->toContain('Cantidad recibida');
});

test('si no se eligio crearlas las compras que no existen se omiten', function () {
    $importacion = importarCompras($this->admin, ['2002;10;MAT-1;5;;;;;;;;SOL-B']);

    expect($importacion->filas_con_error)->toBe(1)
        ->and($importacion->errores[0]['mensaje'])->toBe('La compra con Solped 2002 y material MAT-1 no existe: se omitió.')
        ->and(Compra::where('solped', '2002')->exists())->toBeFalse();
});

test('al elegir crearlas crea las compras y los items que no existen', function () {
    $otroItem = Item::factory()->for($this->tenant)->create(['codigo' => 'MAT-2']);

    $importacion = importarCompras($this->admin, [
        '2002;10;MAT-1;5;;01/11/2026;;;;;;SOL-B',
        '2002;20;MAT-2;3;;;;;;;;',
        '1001;5;MAT-2;7;;;;;;;;',
    ], crearFaltantes: true);

    $nueva = Compra::where('solped', '2002')->sole();

    expect($importacion)
        ->filas_creadas->toBe(3)
        ->errores->toBe([])
        ->and($nueva)
        ->cod_solicitante->toBe('SOL-B')
        ->estado_compra->toBe(EstadoCompra::OcPendiente)
        ->and($nueva->detalles->pluck('item_id')->all())->toBe([$this->item->id, $otroItem->id])
        // La posición 5 ordena el ítem nuevo antes del que estaba en la 10.
        ->and($this->compra->detalles()->pluck('item_id')->all())->toBe([$otroItem->id, $this->item->id])
        ->and($this->compra->detalles()->pluck('indice')->all())->toBe([10, 20]);
});

test('reporta las filas que no se pueden importar', function (string $fila, string $mensaje) {
    $importacion = importarCompras($this->admin, [$fila], crearFaltantes: true);

    expect($importacion->filas_con_error)->toBe(1)
        ->and($importacion->errores[0]['mensaje'])->toContain($mensaje);
})->with([
    'material que no existe' => ['1001;10;MAT-X;10;;;;;;;;', 'No existe un ítem con el código MAT-X.'],
    'compra nueva sin solicitante' => ['3003;10;MAT-1;10;;;;;;;;', 'El campo Código solicitante es obligatorio.'],
    'item nuevo sin cantidad' => ['3003;10;MAT-1;;;;;;;;;SOL-C', 'El campo Cantidad solicitada es obligatorio.'],
    'oc sin liberar la solped' => ['1001;10;MAT-1;10;;;OC-1;;;;;', 'Falta la fecha de liberación de la Solped.'],
    'recepcion sin nota de ingreso' => ['1001;10;MAT-1;10;10;01/11/2026;OC-1;05/11/2026;;18/11/2026;;', 'Falta la nota de ingreso para recibir el ítem.'],
    'mas recibido que solicitado' => ['1001;10;MAT-1;10;12;01/11/2026;OC-1;05/11/2026;;18/11/2026;NI-1;', 'La cantidad recibida no puede ser mayor a la solicitada.'],
]);

test('importar compras requiere su propio permiso de importacion', function () {
    $usuario = usuarioConPermisos($this->tenant, [TenantPermission::ComprasEditar, TenantPermission::ComprasCrear]);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'compras'))->assertForbidden();

    $usuario->givePermissionTo(TenantPermission::ImportarCompras->value);

    $this->actingAs($usuario)->get(route('importaciones.plantilla', 'compras'))->assertOk();
});

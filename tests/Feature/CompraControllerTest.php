<?php

use App\Enums\EstadoCompra;
use App\Enums\TenantPermission;
use App\Models\Tenant;
use App\Models\User;
use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use App\Modules\Inventario\Models\EntradaItem;
use App\Modules\Inventario\Models\Item;

beforeEach(function () {
    $this->tenant = Tenant::factory()->create();
    $this->admin = User::factory()->forTenant($this->tenant)->create();
    $this->item = Item::factory()->for($this->tenant)->create(['precio_unitario' => 20]);
    $this->compra = Compra::factory()->for($this->tenant)->create();
});

/** Datos de una compra con un ítem; $cabecera y $detalle se mezclan sobre los de base. */
function datosCompra(Item $item, array $cabecera = [], array $detalle = []): array
{
    return [
        'solped' => 'SOL-100',
        'cod_solicitante' => 'SOLIC-1',
        ...$cabecera,
        'detalles' => [[
            'item_id' => $item->id,
            'cantidad_solicitada' => 10,
            ...$detalle,
        ]],
    ];
}

/** Cabecera de una compra lista para recibir: Solped liberada, OC y nota de ingreso. */
function cabeceraParaRecibir(): array
{
    return [
        'fecha_liberacion_solped' => '2026-11-01',
        'numero_oc' => 'OC-555',
        'fecha_liberacion_oc' => '2026-11-05',
        'nota_ingreso' => 'NI-777',
    ];
}

/** Lo recibido de un ítem de 10 unidades solicitadas, con la nota de ingreso con que llegó. */
function recibido(float $cantidad, string $fecha = '2026-11-20', string $notaIngreso = 'NI-777'): array
{
    return ['cantidad_recibida' => $cantidad, 'fecha_recepcion' => $fecha, 'nota_ingreso' => $notaIngreso];
}

test('crea una compra con sus items cada 10 posiciones y su fecha estimada de entrega', function () {
    $otroItem = Item::factory()->for($this->tenant)->create();

    $this->actingAs($this->admin)
        ->post(route('compras.store'), [
            'solped' => 'SOL-200',
            'cod_solicitante' => 'SOLIC-1',
            'fecha_liberacion_solped' => '2026-12-01',
            'fecha_estimada_entrega' => '2026-12-20',
            'detalles' => [
                ['item_id' => $this->item->id, 'cantidad_solicitada' => 4, 'fecha_estimada_entrega' => '2026-12-20'],
                ['item_id' => $otroItem->id, 'cantidad_solicitada' => 2],
            ],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('compras.index'));

    $compra = Compra::with('detalles')->where('solped', 'SOL-200')->sole();

    expect($compra)
        ->tenant_id->toBe($this->tenant->id)
        ->estado_compra->toBe(EstadoCompra::OcPendiente)
        ->fecha_estimada_entrega->toDateString()->toBe('2026-12-20')
        ->and($compra->detalles->pluck('item_id')->all())->toBe([$this->item->id, $otroItem->id])
        ->and($compra->detalles->pluck('indice')->all())->toBe([10, 20])
        ->and($compra->detalles->pluck('estado_item')->all())->toBe([EstadoCompra::OcPendiente, EstadoCompra::OcPendiente]);
});

test('al registrar la compra se ignoran la OC, la nota de ingreso y lo recibido', function () {
    $this->actingAs($this->admin)
        ->post(route('compras.store'), datosCompra($this->item, [...cabeceraParaRecibir(), 'fecha_recepcion' => '2026-11-20'], recibido(10)))
        ->assertSessionHasNoErrors();

    $compra = Compra::with('detalles')->where('solped', 'SOL-100')->sole();

    expect($compra)
        ->numero_oc->toBeNull()
        ->fecha_liberacion_oc->toBeNull()
        ->nota_ingreso->toBeNull()
        ->fecha_recepcion->toBeNull()
        ->estado_compra->toBe(EstadoCompra::OcPendiente)
        ->and($compra->detalles->sole()->cantidad_recibida)->toBeNull()
        ->and(EntradaItem::count())->toBe(0);
});

test('el estado de la compra y del item sigue los datos registrados', function (array $cabecera, array $detalle, EstadoCompra $estado) {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, $cabecera, $detalle))
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('compras.index'));

    $this->compra->refresh()->load('detalles');

    expect($this->compra->estado_compra)->toBe($estado)
        ->and($this->compra->detalles->sole()->estado_item)->toBe($estado);
})->with([
    'solped sin liberar' => [[], [], EstadoCompra::SolpedSinLiberar],
    'oc pendiente' => [['fecha_liberacion_solped' => '2026-11-01'], [], EstadoCompra::OcPendiente],
    'entrega pendiente' => [cabeceraParaRecibir(), [], EstadoCompra::EntregaPendiente],
    'entrega parcial' => [cabeceraParaRecibir(), recibido(4), EstadoCompra::EntregaParcial],
    'entrega finalizada' => [cabeceraParaRecibir(), recibido(10), EstadoCompra::EntregaFinalizada],
]);

test('la compra queda en entrega parcial mientras algun item no se haya recibido completo', function () {
    $otroItem = Item::factory()->for($this->tenant)->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), [
            ...datosCompra($this->item, cabeceraParaRecibir()),
            'detalles' => [
                ['item_id' => $this->item->id, 'cantidad_solicitada' => 5, ...recibido(5)],
                ['item_id' => $otroItem->id, 'cantidad_solicitada' => 3],
            ],
        ])
        ->assertSessionHasNoErrors();

    $this->compra->refresh()->load('detalles');

    expect($this->compra->estado_compra)->toBe(EstadoCompra::EntregaParcial)
        ->and($this->compra->fecha_recepcion)->toBeNull()
        ->and($this->compra->detalles->pluck('estado_item')->all())->toBe([EstadoCompra::EntregaFinalizada, EstadoCompra::EntregaPendiente]);
});

test('guarda la fecha de recepcion de la compra que se registra al editarla', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, [...cabeceraParaRecibir(), 'fecha_recepcion' => '2026-11-25'], recibido(10, '2026-11-25')))
        ->assertSessionHasNoErrors();

    expect($this->compra->refresh())
        ->estado_compra->toBe(EstadoCompra::EntregaFinalizada)
        ->nota_ingreso->toBe('NI-777')
        ->fecha_recepcion->toDateString()->toBe('2026-11-25');
});

test('lo recibido de un item cuenta como entrada recibida en su stock', function (float $cantidad) {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), recibido($cantidad)))
        ->assertSessionHasNoErrors();

    expect(EntradaItem::sole())
        ->item_id->toBe($this->item->id)
        ->detalle_compra_id->toBe(DetalleCompra::sole()->id)
        ->cantidad->toBe(number_format($cantidad, 2, '.', ''))
        ->recibido->toBeTrue()
        ->fecha_recibido->toDateString()->toBe('2026-11-20')
        ->codigo_compra->toBe('OC-555')
        ->precio_unitario->toBe('20.00')
        ->and(Item::conMovimientos()->find($this->item->id)->stock)->toBe($cantidad);
})->with([
    'entrega parcial' => [4.0],
    'entrega finalizada' => [10.0],
]);

test('un item con entrega pendiente no genera entrada', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir()))
        ->assertSessionHasNoErrors();

    expect(EntradaItem::count())->toBe(0);
});

test('al completar una entrega parcial se actualiza la misma entrada', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), recibido(4)));

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), [
            'id' => DetalleCompra::sole()->id,
            ...recibido(10, '2026-11-28'),
        ]))
        ->assertSessionHasNoErrors();

    expect(EntradaItem::sole())
        ->cantidad->toBe('10.00')
        ->fecha_recibido->toDateString()->toBe('2026-11-28')
        ->and($this->compra->refresh()->estado_compra)->toBe(EstadoCompra::EntregaFinalizada)
        ->and(DetalleCompra::count())->toBe(1);
});

test('cada item guarda la nota de ingreso con la que llego', function () {
    $otroItem = Item::factory()->for($this->tenant)->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), [
            ...datosCompra($this->item, cabeceraParaRecibir(), recibido(10, '2026-11-20', 'NI-777')),
            'detalles' => [
                ['item_id' => $this->item->id, 'cantidad_solicitada' => 10, ...recibido(10, '2026-11-20', 'NI-777')],
                ['item_id' => $otroItem->id, 'cantidad_solicitada' => 10, ...recibido(10, '2026-11-26', 'NI-778')],
            ],
        ])
        ->assertSessionHasNoErrors();

    expect($this->compra->detalles()->pluck('nota_ingreso')->all())->toBe(['NI-777', 'NI-778'])
        ->and(EntradaItem::where('item_id', $otroItem->id)->sole()->observaciones)->toContain('NI-778');
});

test('cada item guarda la OC en la que quedo y su liberacion', function () {
    $otroItem = Item::factory()->for($this->tenant)->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), [
            ...datosCompra($this->item, cabeceraParaRecibir()),
            'detalles' => [
                ['item_id' => $this->item->id, 'cantidad_solicitada' => 10, 'numero_oc' => 'OC-555', 'fecha_liberacion_oc' => '2026-11-05', ...recibido(10)],
                ['item_id' => $otroItem->id, 'cantidad_solicitada' => 10, 'numero_oc' => 'OC-556', 'fecha_liberacion_oc' => '2026-11-08', ...recibido(10)],
            ],
        ])
        ->assertSessionHasNoErrors();

    $detalles = $this->compra->detalles()->get();

    expect($detalles->pluck('numero_oc')->all())->toBe(['OC-555', 'OC-556'])
        ->and($detalles->map(fn (DetalleCompra $detalle): string => $detalle->fecha_liberacion_oc->toDateString())->all())->toBe(['2026-11-05', '2026-11-08'])
        ->and(EntradaItem::where('item_id', $otroItem->id)->sole()->codigo_compra)->toBe('OC-556');
});

test('la nota de ingreso de un item que no se ha recibido no se guarda', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), ['nota_ingreso' => 'NI-777']))
        ->assertSessionHasNoErrors();

    expect(DetalleCompra::sole()->nota_ingreso)->toBeNull();
});

test('una cantidad recibida sin fecha de recepcion no cuenta como recibida', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), ['cantidad_recibida' => 10]))
        ->assertSessionHasNoErrors();

    expect(DetalleCompra::sole())
        ->cantidad_recibida->toBeNull()
        ->estado_item->toBe(EstadoCompra::EntregaPendiente)
        ->and(EntradaItem::count())->toBe(0);
});

test('si se borra lo recibido de un item se quita su entrada', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), recibido(4)));

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), ['id' => DetalleCompra::sole()->id]))
        ->assertSessionHasNoErrors();

    expect(EntradaItem::count())->toBe(0)
        ->and(DetalleCompra::sole()->estado_item)->toBe(EstadoCompra::EntregaPendiente);
});

test('editar la compra quita los items que ya no vienen si no se han recibido', function () {
    $quitado = DetalleCompra::factory()->for($this->compra)->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item))
        ->assertSessionHasNoErrors();

    expect(DetalleCompra::find($quitado->id))->toBeNull()
        ->and($this->compra->detalles()->pluck('item_id')->all())->toBe([$this->item->id]);
});

test('no se puede quitar de la compra un item que ya se recibio', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), recibido(4)));
    $otroItem = Item::factory()->for($this->tenant)->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($otroItem, cabeceraParaRecibir()))
        ->assertSessionHasErrors(['detalles' => 'No se puede quitar un ítem que ya se recibió: su entrada ya cuenta en el stock.']);

    expect(DetalleCompra::sole()->item_id)->toBe($this->item->id)
        ->and(EntradaItem::count())->toBe(1);
});

test('valida los campos requeridos', function () {
    $this->actingAs($this->admin)
        ->post(route('compras.store'), [])
        ->assertSessionHasErrors(['solped', 'cod_solicitante', 'detalles']);

    expect(Compra::count())->toBe(1);
});

test('al editar cada paso exige el anterior', function (array $cabecera, array $detalle, string $campo, string $mensaje) {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, $cabecera, $detalle))
        ->assertSessionHasErrors([$campo => $mensaje]);

    expect($this->compra->detalles()->count())->toBe(0);
})->with([
    'oc sin solped liberada' => [['numero_oc' => 'OC-1'], [], 'numero_oc', 'Registra primero la fecha de liberación de la Solped.'],
    'fecha estimada sin solped liberada' => [['fecha_estimada_entrega' => '2026-12-20'], [], 'fecha_estimada_entrega', 'Registra primero la fecha de liberación de la Solped.'],
    'nota de ingreso sin oc' => [['fecha_liberacion_solped' => '2026-11-01', 'nota_ingreso' => 'NI-1'], [], 'nota_ingreso', 'Registra primero el número de OC y su fecha de liberación.'],
    'nota de ingreso sin liberar la oc' => [['fecha_liberacion_solped' => '2026-11-01', 'numero_oc' => 'OC-1', 'nota_ingreso' => 'NI-1'], [], 'nota_ingreso', 'Registra primero el número de OC y su fecha de liberación.'],
    'fecha de recepcion sin nota de ingreso' => [['fecha_liberacion_solped' => '2026-11-01', 'numero_oc' => 'OC-1', 'fecha_recepcion' => '2026-11-20'], [], 'fecha_recepcion', 'Registra primero la nota de ingreso.'],
    'recepcion de un item sin nota de ingreso' => [['fecha_liberacion_solped' => '2026-11-01', 'numero_oc' => 'OC-1'], recibido(1), 'detalles.0.cantidad_recibida', 'Registra primero la nota de ingreso para recibir ítems.'],
    'oc de un item sin la de la compra' => [['fecha_liberacion_solped' => '2026-11-01'], ['numero_oc' => 'OC-1'], 'detalles.0.numero_oc', 'Registra primero el número de OC de la compra.'],
    'nota de ingreso de un item sin la de la compra' => [['fecha_liberacion_solped' => '2026-11-01', 'numero_oc' => 'OC-1', 'fecha_liberacion_oc' => '2026-11-05'], ['nota_ingreso' => 'NI-1'], 'detalles.0.nota_ingreso', 'Registra primero la nota de ingreso de la compra.'],
]);

test('valida lo recibido de cada item', function (array $detalle, string $campo) {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), $detalle))
        ->assertSessionHasErrors($campo);

    expect($this->compra->detalles()->count())->toBe(0);
})->with([
    'mas de lo solicitado' => [recibido(11), 'detalles.0.cantidad_recibida'],
    'fecha sin cantidad' => [['fecha_recepcion' => '2026-11-20', 'nota_ingreso' => 'NI-777'], 'detalles.0.cantidad_recibida'],
    'fecha sin nota de ingreso del item' => [['fecha_recepcion' => '2026-11-20', 'cantidad_recibida' => 10], 'detalles.0.nota_ingreso'],
]);

test('no acepta items de otro tenant', function () {
    $itemAjeno = Item::factory()->create();

    $this->actingAs($this->admin)
        ->post(route('compras.store'), datosCompra($itemAjeno))
        ->assertSessionHasErrors('detalles.0.item_id');
});

test('no acepta un item de otra compra al editar', function () {
    $ajeno = DetalleCompra::factory()->for(Compra::factory()->for($this->tenant))->create();

    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, [], ['id' => $ajeno->id]))
        ->assertSessionHasErrors('detalles.0.id');
});

test('elimina una compra sin items recibidos junto con sus items', function () {
    DetalleCompra::factory()->for($this->compra)->create();

    $this->actingAs($this->admin)
        ->delete(route('compras.destroy', $this->compra))
        ->assertRedirect(route('compras.index'));

    expect(Compra::count())->toBe(0)
        ->and(DetalleCompra::count())->toBe(0);
});

test('no elimina una compra con items ya recibidos', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item, cabeceraParaRecibir(), recibido(4)));

    $this->actingAs($this->admin)
        ->delete(route('compras.destroy', $this->compra))
        ->assertRedirect();

    expect(Compra::count())->toBe(1)
        ->and(EntradaItem::count())->toBe(1);
});

test('lista las compras del tenant con sus items', function () {
    $this->actingAs($this->admin)
        ->put(route('compras.update', $this->compra), datosCompra($this->item));
    Compra::factory()->create();

    $this->actingAs($this->admin)
        ->get(route('compras.index'))
        ->assertInertia(fn ($page) => $page
            ->component('compras/index')
            ->has('compras', 1)
            ->where('compras.0.solped', 'SOL-100')
            ->where('compras.0.estado_compra', 'SOLPED_SIN_LIBERAR')
            ->where('compras.0.detalles.0.item_nombre', $this->item->nombre)
            ->where('compras.0.detalles.0.indice', 10)
            ->has('items', 1));
});

test('un usuario sin permiso no puede ver ni crear compras', function () {
    $usuario = usuarioConPermisos($this->tenant, [TenantPermission::ItemsVer]);

    $this->actingAs($usuario)->get(route('compras.index'))->assertForbidden();
    $this->actingAs($usuario)->post(route('compras.store'), datosCompra($this->item))->assertForbidden();

    expect(Compra::count())->toBe(1);
});

test('no se puede editar ni eliminar la compra de otro tenant', function () {
    $ajena = Compra::factory()->create();

    $this->actingAs($this->admin)->put(route('compras.update', $ajena), datosCompra($this->item))->assertForbidden();
    $this->actingAs($this->admin)->delete(route('compras.destroy', $ajena))->assertForbidden();

    expect($ajena->refresh()->deleted_at)->toBeNull();
});

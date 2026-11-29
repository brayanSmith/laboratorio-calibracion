<?php

use App\Models\Tenant;
use App\Modules\Catalogos\Models\Cliente;

beforeEach(function () {
    $this->cliente = Cliente::factory()->for(Tenant::factory()->create())->create([
        'portal_usuario' => 'acme',
        'portal_password' => 'secreto123',
        'portal_activo' => true,
    ]);
});

test('el cliente marca un recorrido como visto y el portal ya no lo cuenta como pendiente', function () {
    $actualizado = $this->cliente->updated_at;

    $this->actingAs($this->cliente, 'cliente')
        ->postJson(route('portal.recorridos.visto', 'equipos'))
        ->assertOk()
        ->assertExactJson(['recorridos_vistos' => ['equipos']]);

    // Repetirlo no lo duplica.
    $this->actingAs($this->cliente, 'cliente')
        ->postJson(route('portal.recorridos.visto', 'equipos'))
        ->assertExactJson(['recorridos_vistos' => ['equipos']]);

    $this->cliente->refresh();

    expect($this->cliente->portal_recorridos_vistos)->toBe(['equipos'])
        ->and($this->cliente->updated_at->equalTo($actualizado))->toBeTrue();

    $this->actingAs($this->cliente, 'cliente')
        ->get(route('portal.cuenta'))
        ->assertInertia(fn ($page) => $page->where('recorridosVistos', ['equipos']));
});

test('los recorridos que ya no existen no se comparten con el portal', function () {
    $this->cliente->forceFill(['portal_recorridos_vistos' => ['equipos-viejo', 'cuenta']])->save();

    $this->actingAs($this->cliente, 'cliente')
        ->get(route('portal.cuenta'))
        ->assertInertia(fn ($page) => $page->where('recorridosVistos', ['cuenta']));
});

test('un recorrido desconocido da 404', function () {
    $this->actingAs($this->cliente, 'cliente')
        ->postJson(route('portal.recorridos.visto', 'no-existe'))
        ->assertNotFound();

    expect($this->cliente->refresh()->portal_recorridos_vistos)->toBeNull();
});

test('sin sesion de cliente no se marca ningun recorrido', function () {
    $this->post(route('portal.recorridos.visto', 'equipos'))
        ->assertRedirect(route('portal.login'));

    expect($this->cliente->refresh()->portal_recorridos_vistos)->toBeNull();
});

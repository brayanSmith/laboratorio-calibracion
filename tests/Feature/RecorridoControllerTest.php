<?php

use App\Enums\TenantPermission;
use App\Models\Tenant;

beforeEach(function () {
    $this->usuario = usuarioConPermisos(Tenant::factory()->create(), [TenantPermission::ClientesVer]);
});

test('el usuario marca un recorrido como visto y el laboratorio ya no lo cuenta como pendiente', function () {
    $actualizado = $this->usuario->updated_at;

    $this->actingAs($this->usuario)
        ->postJson(route('recorridos.visto', 'clientes'))
        ->assertOk()
        ->assertExactJson(['recorridos_vistos' => ['clientes']]);

    // Repetirlo no lo duplica.
    $this->actingAs($this->usuario)
        ->postJson(route('recorridos.visto', 'clientes'))
        ->assertExactJson(['recorridos_vistos' => ['clientes']]);

    $this->usuario->refresh();

    expect($this->usuario->recorridos_vistos)->toBe(['clientes'])
        ->and($this->usuario->updated_at->equalTo($actualizado))->toBeTrue();

    $this->actingAs($this->usuario)
        ->get(route('clientes.index'))
        ->assertInertia(fn ($page) => $page
            ->where('recorridosVistos', ['clientes'])
            ->missing('auth.user.recorridos_vistos'));
});

test('los recorridos que ya no existen no se comparten con el laboratorio', function () {
    $this->usuario->forceFill(['recorridos_vistos' => ['clientes-viejo', 'catalogo']])->save();

    $this->actingAs($this->usuario)
        ->get(route('clientes.index'))
        ->assertInertia(fn ($page) => $page->where('recorridosVistos', ['catalogo']));
});

test('un recorrido desconocido da 404', function () {
    $this->actingAs($this->usuario)
        ->postJson(route('recorridos.visto', 'no-existe'))
        ->assertNotFound();

    expect($this->usuario->refresh()->recorridos_vistos)->toBeNull();
});

test('sin sesion no se marca ningun recorrido', function () {
    $this->post(route('recorridos.visto', 'clientes'))
        ->assertRedirect(route('login'));

    expect($this->usuario->refresh()->recorridos_vistos)->toBeNull();
});

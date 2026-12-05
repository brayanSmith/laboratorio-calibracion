<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('detalle_compras', function (Blueprint $table) {
            // Cada ítem de la Solped puede quedar en una OC distinta, liberada en su fecha.
            $table->string('numero_oc')->nullable()->after('cantidad_solicitada');
            $table->date('fecha_liberacion_oc')->nullable()->after('numero_oc');
        });

        // Los ítems existentes toman la OC de su compra.
        DB::table('detalle_compras')->update([
            'numero_oc' => DB::raw('(select compras.numero_oc from compras where compras.id = detalle_compras.compra_id)'),
            'fecha_liberacion_oc' => DB::raw('(select compras.fecha_liberacion_oc from compras where compras.id = detalle_compras.compra_id)'),
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('detalle_compras', function (Blueprint $table) {
            $table->dropColumn(['numero_oc', 'fecha_liberacion_oc']);
        });
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('entrada_items', function (Blueprint $table) {
            // La entrada que generó la entrega (parcial o finalizada) de un ítem de una compra.
            $table->foreignId('detalle_compra_id')
                ->nullable()
                ->unique()
                ->after('item_id')
                ->constrained('detalle_compras')
                ->nullOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('entrada_items', function (Blueprint $table) {
            $table->dropConstrainedForeignId('detalle_compra_id');
        });
    }
};

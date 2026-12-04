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
        Schema::create('detalle_compras', function (Blueprint $table) {
            $table->id();
            $table->foreignId('compra_id')->constrained('compras')->onDelete('cascade');
            $table->integer('indice');
            $table->foreignId('item_id')->constrained('items')->onDelete('cascade');
            $table->decimal('cantidad_solicitada', 10, 2);
            $table->decimal('cantidad_recibida', 10, 2)->nullable();
            $table->date('fecha_estimada_entrega')->nullable();
            $table->date('fecha_recepcion')->nullable();
            $table->string('estado_item');
            $table->foreignId('tenant_id')->constrained('tenants')->onDelete('cascade');
            $table->timestamps();
            $table->softDeletes();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('detalle_compras');
    }
};

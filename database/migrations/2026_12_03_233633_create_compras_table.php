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
        Schema::create('compras', function (Blueprint $table) {
            $table->id();
            $table->string('solped');
            $table->date('fecha_liberacion_solped')->nullable();
            $table->string('numero_oc')->nullable();
            $table->date('fecha_liberacion_oc')->nullable();
            $table->string('nota_ingreso')->nullable();
            $table->date('fecha_estimada_entrega')->nullable();
            $table->date('fecha_recepcion')->nullable();
            $table->string('estado_compra');
            $table->string('cod_solicitante');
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
        Schema::dropIfExists('compras');
    }
};

<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Los equipos patrón de referencia usados en la calibración (lista de IDs de equipos),
     * que el certificado muestra en su tabla de trazabilidad.
     */
    public function up(): void
    {
        Schema::table('calibracions', function (Blueprint $table) {
            $table->json('trazabilidad')->nullable()->after('procedimiento_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('calibracions', function (Blueprint $table) {
            $table->dropColumn('trazabilidad');
        });
    }
};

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
        Schema::table('importacions', function (Blueprint $table) {
            // Para los tipos que actualizan lo que ya existe (ej. compras): si las filas de un
            // registro que no existe lo crean o se omiten.
            $table->boolean('crear_faltantes')->default(false)->after('reemplazar_existentes');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('importacions', function (Blueprint $table) {
            $table->dropColumn('crear_faltantes');
        });
    }
};

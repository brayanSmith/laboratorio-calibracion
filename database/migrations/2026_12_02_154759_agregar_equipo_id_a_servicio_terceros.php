<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * El certificado inicial de un patrón de referencia se registra como un servicio de
     * tercero sin orden de trabajo: va ligado directamente al equipo (equipo_id).
     */
    public function up(): void
    {
        Schema::table('servicio_terceros', function (Blueprint $table) {
            $table->foreignId('orden_trabajo_id')->nullable()->change();
            $table->foreignId('equipo_id')->nullable()->after('orden_trabajo_id')->constrained('equipos')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('servicio_terceros', function (Blueprint $table) {
            $table->dropConstrainedForeignId('equipo_id');
        });

        Schema::table('servicio_terceros', function (Blueprint $table) {
            $table->foreignId('orden_trabajo_id')->nullable(false)->change();
        });
    }
};

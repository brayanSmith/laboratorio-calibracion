<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Los recorridos guiados del portal que el cliente ya vio (ver RecorridoPortal), para
     * mostrárselos solos solo la primera vez, en cualquier dispositivo.
     */
    public function up(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            $table->json('portal_recorridos_vistos')->nullable()->after('portal_ultimo_acceso');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('clientes', function (Blueprint $table) {
            $table->dropColumn('portal_recorridos_vistos');
        });
    }
};

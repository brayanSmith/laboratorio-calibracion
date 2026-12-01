<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Los recorridos guiados del laboratorio que el usuario ya vio (ver RecorridoLaboratorio),
     * para mostrárselos solos solo la primera vez, en cualquier dispositivo.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->json('recorridos_vistos')->nullable()->after('must_change_password');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('recorridos_vistos');
        });
    }
};

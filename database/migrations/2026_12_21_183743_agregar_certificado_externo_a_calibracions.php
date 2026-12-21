<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Si el certificado de la calibración no lo genera el sistema sino que se adjuntó el PDF
     * que entregó un banco externo (ver GenerarCertificadoCalibracion::adjuntar()).
     */
    public function up(): void
    {
        Schema::table('calibracions', function (Blueprint $table) {
            $table->boolean('certificado_externo')->default(false)->after('pdf_certificado');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('calibracions', function (Blueprint $table) {
            $table->dropColumn('certificado_externo');
        });
    }
};

<?php

namespace App\Concerns;

use Illuminate\Validation\Rule;

/**
 * Reglas del certificado inicial de un patrón de referencia, que se sube desde el formulario
 * del equipo (crear o editar) solo si está marcado como patrón. Es opcional, pero si se llena
 * un campo se exigen todos. Sin marcar el patrón, los campos se ignoran.
 */
trait ValidaPatronInicial
{
    /**
     * @return array<string, array<mixed>>
     */
    protected function reglasPatronInicial(int $tenantId, bool $permitido = true): array
    {
        $campos = ['patron_inicial.pdf', 'patron_inicial.numero_certificado', 'patron_inicial.fecha_servicio', 'patron_inicial.empresa_tercero_id'];
        $requeridoCon = fn (string $campo): string => 'required_with:'.implode(',', array_diff($campos, [$campo]));

        return [
            'patron_inicial' => ['exclude_unless:patron_referencia,true', 'nullable', 'array'],
            'patron_inicial.pdf' => [
                'exclude_unless:patron_referencia,true',
                'nullable',
                $requeridoCon('patron_inicial.pdf'),
                Rule::prohibitedIf(! $permitido),
                'file',
                'mimes:pdf',
                'max:10240',
            ],
            'patron_inicial.numero_certificado' => ['exclude_unless:patron_referencia,true', 'nullable', $requeridoCon('patron_inicial.numero_certificado'), 'string', 'max:100'],
            'patron_inicial.fecha_servicio' => ['exclude_unless:patron_referencia,true', 'nullable', $requeridoCon('patron_inicial.fecha_servicio'), 'date', 'before_or_equal:today'],
            'patron_inicial.empresa_tercero_id' => [
                'exclude_unless:patron_referencia,true',
                'nullable',
                $requeridoCon('patron_inicial.empresa_tercero_id'),
                'integer',
                Rule::exists('empresa_terceros', 'id')->where('tenant_id', $tenantId)->withoutTrashed(),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function atributosPatronInicial(): array
    {
        return [
            'patron_inicial.pdf' => 'certificado del patrón inicial',
            'patron_inicial.numero_certificado' => 'número del certificado',
            'patron_inicial.fecha_servicio' => 'fecha del servicio',
            'patron_inicial.empresa_tercero_id' => 'laboratorio tercero',
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function mensajesPatronInicial(): array
    {
        return [
            'patron_inicial.pdf.prohibited' => 'El equipo ya tiene servicios registrados: el certificado inicial del patrón solo se sube a un equipo sin mantenimientos ni calibraciones.',
            'patron_inicial.fecha_servicio.before_or_equal' => 'La fecha del servicio no puede ser futura.',
        ];
    }
}

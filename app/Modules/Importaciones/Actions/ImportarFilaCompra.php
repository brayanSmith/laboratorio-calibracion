<?php

namespace App\Modules\Importaciones\Actions;

use App\Modules\Compras\Actions\GuardarCompra;
use App\Modules\Compras\Models\Compra;
use App\Modules\Compras\Models\DetalleCompra;
use App\Modules\Inventario\Models\Item;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Actualiza (o crea) un ítem de una compra a partir de una fila del CSV, como el que
 * exporta el sistema de compras: cada fila es un material de una Solped. El registro se
 * busca por la Solped y el Material (código del ítem); lo que la fila trae vacío conserva
 * lo guardado. Se guarda con GuardarCompra, igual que desde el formulario: recalcula los
 * estados y lo recibido entra al stock del ítem.
 */
class ImportarFilaCompra extends ImportadorFila
{
    /** Datos de la cabecera de la compra que la fila puede cambiar. */
    private const CAMPOS_DE_LA_COMPRA = ['cod_solicitante', 'fecha_liberacion_solped'];

    /** Datos del ítem que, si el ítem no los tiene, se toman de la compra. */
    private const CAMPOS_DEL_ITEM_CON_RESPALDO = ['numero_oc', 'fecha_liberacion_oc'];

    private const FECHAS = ['fecha_liberacion_solped', 'fecha_liberacion_oc', 'fecha_estimada_entrega', 'fecha_recepcion'];

    public static function campos(): array
    {
        return [
            self::campo('solped', 'Solped', true, 'Con el Material identifica el registro que se actualiza.'),
            self::campo('posicion', 'Posición (ítem)', false, 'Posición del ítem en la compra (10, 20, 30...): ordena los ítems.'),
            self::campo('material', 'Material', true, 'Código del ítem; debe existir en el inventario.'),
            self::campo('cantidad_solicitada', 'Cantidad solicitada', false, 'Obligatoria en los ítems nuevos.'),
            self::campo('cantidad_recibida', 'Cantidad recibida', false, 'Cuenta como recibida solo si la fila tiene fecha de recepción.'),
            self::campo('fecha_liberacion_solped', 'Fecha liberación Solped'),
            self::campo('numero_oc', 'Número OC'),
            self::campo('fecha_liberacion_oc', 'Fecha liberación OC'),
            self::campo('fecha_estimada_entrega', 'Fecha estimada entrega'),
            self::campo('fecha_recepcion', 'Fecha recepción'),
            self::campo('nota_ingreso', 'Nota ingreso', false, 'Nota de ingreso con la que llegó el ítem.'),
            self::campo('cod_solicitante', 'Código solicitante', false, 'Obligatorio en las compras nuevas.'),
        ];
    }

    /**
     * Encabezados abreviados del reporte del sistema de compras ("Cant.Solic", "Fec.Lib.OC"...).
     * "SolPed", "Material" y "Numero OC" ya coinciden con la clave o la etiqueta.
     */
    public static function alias(): array
    {
        return [
            'cantidad_solicitada' => ['Cant.Solic'],
            'cantidad_recibida' => ['Cant.Atend'],
            'fecha_liberacion_solped' => ['Fec.Lib.So'],
            'fecha_liberacion_oc' => ['Fec.Lib.OC'],
            'fecha_estimada_entrega' => ['Fecha Esti'],
            'fecha_recepcion' => ['F.Recepcio'],
            'nota_ingreso' => ['Nota Ingre'],
            'cod_solicitante' => ['Solicitante'],
        ];
    }

    public static function ejemplo(): array
    {
        return [
            'solped' => '10045678',
            'posicion' => '10',
            'material' => 'REP-0001',
            'cantidad_solicitada' => '10',
            'cantidad_recibida' => '4',
            'fecha_liberacion_solped' => '01/11/2026',
            'numero_oc' => '4500012345',
            'fecha_liberacion_oc' => '05/11/2026',
            'fecha_estimada_entrega' => '20/11/2026',
            'fecha_recepcion' => '18/11/2026',
            'nota_ingreso' => '5000098765',
            'cod_solicitante' => 'SOL-01',
        ];
    }

    public static function nota(): ?string
    {
        return 'Cada fila es un ítem de una compra: se busca por la Solped y el Material (código del ítem) y se actualiza con lo que traiga la fila; lo vacío conserva lo guardado. Antes de importar se avisa cuáles no existen, para que elijas si crearlas. Lo recibido entra al stock de los ítems, como desde el formulario.';
    }

    public static function avisaFaltantes(): bool
    {
        return true;
    }

    public function faltantes(array $filas): array
    {
        $pares = collect($filas)
            ->map(fn (array $fila): array => [trim((string) ($fila['solped'] ?? '')), trim((string) ($fila['material'] ?? ''))])
            ->filter(fn (array $par): bool => $par[0] !== '' && $par[1] !== '')
            ->unique(fn (array $par): string => "{$par[0]}|{$par[1]}")
            ->values();

        $existentes = $pares->pluck(0)->unique()->chunk(500)
            ->flatMap(fn ($solpeds) => DetalleCompra::query()
                ->join('compras', 'compras.id', '=', 'detalle_compras.compra_id')
                ->join('items', 'items.id', '=', 'detalle_compras.item_id')
                ->where('compras.tenant_id', $this->tenantId)
                ->whereNull('compras.deleted_at')
                ->whereIn('compras.solped', $solpeds->all())
                ->get(['compras.solped', 'items.codigo'])
                ->map(fn (DetalleCompra $detalle): string => "{$detalle->solped}|{$detalle->codigo}"))
            ->flip();

        return $pares
            ->reject(fn (array $par): bool => $existentes->has("{$par[0]}|{$par[1]}"))
            ->map(fn (array $par): string => "Solped {$par[0]} · Material {$par[1]}")
            ->values()
            ->all();
    }

    public function importar(array $valores): DetalleCompra
    {
        $datos = $this->limpiar($valores);

        foreach (['posicion', 'cantidad_solicitada', 'cantidad_recibida'] as $campo) {
            if ($datos[$campo] !== null) {
                $datos[$campo] = self::numero($datos[$campo]);
            }
        }

        // El sistema de compras exporta 0 recibido mientras el ítem no ha llegado: es lo
        // mismo que no traer la cantidad (y no exige nota de ingreso ni fecha de recepción).
        if (is_numeric($datos['cantidad_recibida']) && (float) $datos['cantidad_recibida'] === 0.0) {
            $datos['cantidad_recibida'] = null;
        }

        foreach (self::FECHAS as $campo) {
            if ($datos[$campo] !== null) {
                $datos[$campo] = $this->fecha($datos[$campo]);
            }
        }

        $this->validar($datos, [
            'solped' => ['required', 'string', 'max:50'],
            'material' => ['required', 'string', 'max:255'],
        ]);

        $item = Item::query()
            ->where('tenant_id', $this->tenantId)
            ->where('codigo', $datos['material'])
            ->first() ?? throw ValidationException::withMessages([
                'material' => "No existe un ítem con el código {$datos['material']}.",
            ]);

        $compra = Compra::query()
            ->where('tenant_id', $this->tenantId)
            ->where('solped', $datos['solped'])
            ->with('detalles')
            ->first();
        $detalle = $compra?->detalles->firstWhere('item_id', $item->id);

        if ($detalle === null && ! $this->crearFaltantes) {
            throw ValidationException::withMessages([
                'solped' => "La compra con Solped {$datos['solped']} y material {$datos['material']} no existe: se omitió.",
            ]);
        }

        // Lo que la fila no trae conserva lo guardado.
        foreach (self::CAMPOS_DE_LA_COMPRA as $campo) {
            $datos[$campo] ??= self::valorGuardado($compra, $campo);
        }

        foreach (['cantidad_solicitada', 'cantidad_recibida', 'nota_ingreso', 'fecha_estimada_entrega', 'fecha_recepcion'] as $campo) {
            $datos[$campo] ??= self::valorGuardado($detalle, $campo);
        }

        foreach (self::CAMPOS_DEL_ITEM_CON_RESPALDO as $campo) {
            $datos[$campo] ??= self::valorGuardado($detalle, $campo) ?? self::valorGuardado($compra, $campo);
        }

        $this->validarPasos($datos);

        $guardada = app(GuardarCompra::class)->handle($compra ?? new Compra, [
            'solped' => $datos['solped'],
            'cod_solicitante' => $datos['cod_solicitante'],
            'fecha_liberacion_solped' => $datos['fecha_liberacion_solped'],
            // La cabecera conserva su OC, nota, fecha estimada y recepción; si no tiene, toma las
            // de la fila (cada ítem guarda las suyas).
            'numero_oc' => $compra?->numero_oc ?? $datos['numero_oc'],
            'fecha_liberacion_oc' => $compra?->fecha_liberacion_oc?->toDateString() ?? $datos['fecha_liberacion_oc'],
            'nota_ingreso' => $compra?->nota_ingreso ?? $datos['nota_ingreso'],
            'fecha_estimada_entrega' => $compra?->fecha_estimada_entrega?->toDateString() ?? $datos['fecha_estimada_entrega'],
            'fecha_recepcion' => $compra?->fecha_recepcion?->toDateString() ?? $datos['fecha_recepcion'],
            'detalles' => $this->detallesConLaFila($compra, $detalle, $item, $datos),
        ], $this->tenantId);

        return $guardada->detalles->firstWhere('item_id', $item->id);
    }

    /**
     * Mismas reglas que el formulario de la compra (ver StoreCompraRequest y
     * UpdateCompraRequest): cada paso exige el anterior y lo recibido, la nota de ingreso.
     *
     * @param  array<string, string|null>  $datos
     *
     * @throws ValidationException
     */
    private function validarPasos(array $datos): void
    {
        $sinSolpedLiberada = blank($datos['fecha_liberacion_solped']);
        $sinOcLiberada = blank($datos['numero_oc']) || blank($datos['fecha_liberacion_oc']);
        $sinNotaIngreso = $sinOcLiberada || blank($datos['nota_ingreso']);

        $this->validar($datos, [
            'posicion' => ['nullable', 'integer', 'min:1'],
            'cod_solicitante' => ['required', 'string', 'max:50'],
            'cantidad_solicitada' => ['required', 'numeric', 'gt:0', 'max:99999999.99'],
            'fecha_liberacion_solped' => ['nullable', 'date', 'before_or_equal:today'],
            'fecha_estimada_entrega' => ['nullable', 'date', Rule::prohibitedIf($sinSolpedLiberada)],
            'numero_oc' => ['nullable', 'string', 'max:50', Rule::prohibitedIf($sinSolpedLiberada)],
            'fecha_liberacion_oc' => ['nullable', 'date', 'before_or_equal:today', 'after_or_equal:fecha_liberacion_solped', Rule::prohibitedIf(blank($datos['numero_oc']))],
            'nota_ingreso' => ['nullable', 'string', 'max:50', Rule::prohibitedIf($sinOcLiberada)],
            'cantidad_recibida' => ['nullable', 'numeric', 'gt:0', 'lte:cantidad_solicitada', 'required_with:fecha_recepcion', Rule::prohibitedIf($sinNotaIngreso)],
            'fecha_recepcion' => ['nullable', 'date', 'before_or_equal:today', Rule::prohibitedIf($sinNotaIngreso)],
        ], [
            'fecha_estimada_entrega.prohibited' => 'Falta la fecha de liberación de la Solped.',
            'numero_oc.prohibited' => 'Falta la fecha de liberación de la Solped.',
            'fecha_liberacion_oc.prohibited' => 'Falta el número de OC.',
            'nota_ingreso.prohibited' => 'Falta el número de OC o su fecha de liberación.',
            'cantidad_recibida.prohibited' => 'Falta la nota de ingreso para recibir el ítem.',
            'fecha_recepcion.prohibited' => 'Falta la nota de ingreso para recibir el ítem.',
            'cantidad_recibida.lte' => 'La cantidad recibida no puede ser mayor a la solicitada.',
        ]);
    }

    /**
     * Los ítems de la compra como los recibe GuardarCompra, con el de la fila actualizado o
     * agregado, ordenados por su posición (GuardarCompra los vuelve a numerar de 10 en 10).
     *
     * @param  array<string, string|null>  $datos
     * @return list<array<string, mixed>>
     */
    private function detallesConLaFila(?Compra $compra, ?DetalleCompra $detalle, Item $item, array $datos): array
    {
        $filas = collect($compra?->detalles ?? [])
            ->reject(fn (DetalleCompra $existente): bool => $existente->is($detalle))
            ->map(fn (DetalleCompra $existente): array => [
                'posicion' => $existente->indice,
                'id' => $existente->id,
                'item_id' => $existente->item_id,
                'cantidad_solicitada' => $existente->cantidad_solicitada,
                'fecha_estimada_entrega' => $existente->fecha_estimada_entrega?->toDateString(),
                'numero_oc' => $existente->numero_oc,
                'fecha_liberacion_oc' => $existente->fecha_liberacion_oc?->toDateString(),
                'cantidad_recibida' => $existente->cantidad_recibida,
                'nota_ingreso' => $existente->nota_ingreso,
                'fecha_recepcion' => $existente->fecha_recepcion?->toDateString(),
            ]);

        $filas->push([
            'posicion' => $datos['posicion'] !== null ? (int) $datos['posicion'] : ($detalle?->indice ?? ($filas->max('posicion') ?? 0) + 10),
            'id' => $detalle?->id,
            'item_id' => $item->id,
            'cantidad_solicitada' => $datos['cantidad_solicitada'],
            'fecha_estimada_entrega' => $datos['fecha_estimada_entrega'],
            'numero_oc' => $datos['numero_oc'],
            'fecha_liberacion_oc' => $datos['fecha_liberacion_oc'],
            'cantidad_recibida' => $datos['cantidad_recibida'],
            'nota_ingreso' => $datos['nota_ingreso'],
            'fecha_recepcion' => $datos['fecha_recepcion'],
        ]);

        return $filas->sortBy('posicion')->values()->all();
    }

    /**
     * Valor guardado de un campo, con las fechas como "AAAA-MM-DD" (como las de la fila).
     */
    private static function valorGuardado(Compra|DetalleCompra|null $registro, string $campo): ?string
    {
        $valor = $registro?->getAttribute($campo);

        return match (true) {
            $valor === null => null,
            in_array($campo, self::FECHAS, true) => $valor->toDateString(),
            default => (string) $valor,
        };
    }
}

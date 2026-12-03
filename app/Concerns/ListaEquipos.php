<?php

namespace App\Concerns;

use App\Modules\AlcancesMedicion\Models\MedicionAlcance;
use App\Modules\Catalogos\Models\Area;
use App\Modules\Catalogos\Models\Bahia;
use App\Modules\Catalogos\Models\Cliente;
use App\Modules\Catalogos\Models\Fabricante;
use App\Modules\Catalogos\Models\TipoEquipo;
use App\Modules\Catalogos\Models\TipoMagnitud;
use App\Modules\Catalogos\Models\UnidadMedida;
use App\Modules\Equipos\Models\DocumentoEquipo;
use App\Modules\Equipos\Models\Equipo;
use App\Modules\ServiciosTerceros\Models\EmpresaTercero;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;

trait ListaEquipos
{
    /**
     * Todos los equipos del tenant y las opciones de sus formularios. La tabla los filtra,
     * ordena y pagina en el navegador, así que el servidor no vuelve a intervenir al
     * usarla. La comparten el listado de equipos (todos, para poder reactivarlos) y el
     * dashboard (solo los activos: un equipo inactivo no cuenta ahí).
     *
     * @return array<string, mixed>
     */
    protected function datosListadoEquipos(Request $request, bool $incluirEquipos = true, bool $soloActivos = false): array
    {
        $tenantId = $request->user()->tenant_id;

        return [
            ...($incluirEquipos ? ['equipos' => Equipo::query()
                ->where('tenant_id', $tenantId)
                ->when($soloActivos, fn ($query) => $query->activos())
                ->with($this->relacionesListadoEquipos())
                ->conImpedimentosPatronInicial()
                ->latest()
                ->get()
                ->map(fn (Equipo $equipo) => $this->conDocumentos($equipo))
                ->all()] : []),
            'options' => $this->formOptions($tenantId),
        ];
    }

    /**
     * Relaciones que necesita la tabla de equipos y el detalle de un equipo.
     *
     * @return array<int|string, mixed>
     */
    protected function relacionesListadoEquipos(): array
    {
        return [
            'tipoEquipo:id,nombre,tipo_mantenimiento',
            'fabricante:id,nombre',
            'area:id,nombre',
            'bahia:id,nombre',
            'cliente:id,nombre',
            'cambiosEstado' => fn ($query) => $query->latest('id')->with('usuario:id,name'),
            'equipoEspecificacionTecnica',
            'equipoDocumentos' => fn ($query) => $query->latest(),
            'equipoProgramaciones' => fn ($query) => $query->latest()->with([
                'seguimientos' => fn ($seguimientos) => $seguimientos->with('usuario:id,name')->latest('id'),
            ]),
        ];
    }

    /**
     * Add the equipo's documents (with their public URL) to its array representation, and
     * whether it can still get its certificado inicial de patrón (ver
     * Equipo::puedeRecibirPatronInicial(); en un listado, cárguese con el scope
     * conImpedimentosPatronInicial() para no hacer una consulta por equipo).
     *
     * @return array<string, mixed>
     */
    protected function conDocumentos(Equipo $equipo): array
    {
        $puedeSubirPatronInicial = $equipo->puedeRecibirPatronInicial();

        $documentos = $equipo
            ->loadMissing(['equipoDocumentos' => fn ($query) => $query->latest()])
            ->equipoDocumentos
            ->map(fn (DocumentoEquipo $documento) => [
                'id' => $documento->id,
                'nombre' => $documento->nombre,
                'archivo_url' => $documento->archivoUrl(),
            ]);

        return [
            ...Arr::except($equipo->toArray(), ['patron_inicial_registrado', 'tiene_historicos', 'tiene_servicios']),
            'equipo_documentos' => $documentos,
            'puede_subir_patron_inicial' => $puedeSubirPatronInicial,
            // Solo cuando ya no puede recibir el inicial: el formulario ofrece descargar el
            // certificado vigente en su lugar.
            'certificado_vigente' => $puedeSubirPatronInicial
                ? null
                : (Arr::only($equipo->certificadoCalibracionVigente() ?? [], ['numero', 'url']) ?: null),
        ];
    }

    /**
     * Get the select options for the equipo form, scoped to the given tenant. Includes the
     * alcances de medición registrados (tipo de equipo, modelo y alcance de indicación), to
     * show whether each equipo already has one.
     *
     * @return array{
     *     tipoEquipos: Collection<int, TipoEquipo>,
     *     fabricantes: Collection<int, Fabricante>,
     *     areas: Collection<int, array{id: int, nombre: string, etiqueta: string}>,
     *     bahias: Collection<int, Bahia>,
     *     clientes: Collection<int, Cliente>,
     *     tiposMagnitud: Collection<int, TipoMagnitud>,
     *     unidadesMedida: Collection<int, UnidadMedida>,
     *     alcancesMedicion: Collection<int, MedicionAlcance>,
     *     empresasTerceras: Collection<int, EmpresaTercero>,
     * }
     */
    private function formOptions(int $tenantId): array
    {
        return [
            'tipoEquipos' => TipoEquipo::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre', 'tipo_mantenimiento']),
            'fabricantes' => Fabricante::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre']),
            'areas' => Area::query()
                ->where('tenant_id', $tenantId)
                ->orderBy('nombre')
                ->get(['id', 'nombre', 'descripcion'])
                ->map(fn (Area $area) => ['id' => $area->id, 'nombre' => $area->nombre, 'etiqueta' => $area->etiqueta]),
            'bahias' => Bahia::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre', 'area_id']),
            'clientes' => Cliente::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre']),
            'tiposMagnitud' => TipoMagnitud::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre']),
            'unidadesMedida' => UnidadMedida::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre', 'simbolo']),
            'alcancesMedicion' => MedicionAlcance::query()->where('tenant_id', $tenantId)->get(['tipo_equipo_id', 'modelo', 'alcance_indicacion']),
            'empresasTerceras' => EmpresaTercero::query()->where('tenant_id', $tenantId)->orderBy('nombre')->get(['id', 'nombre']),
        ];
    }
}

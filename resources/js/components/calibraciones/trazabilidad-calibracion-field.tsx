import { ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Combobox from '@/components/combobox';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { formatearFecha } from '@/lib/fechas';
import type { PatronReferenciaOption } from '@/types';

type Props = {
    /** IDs de los patrones ya elegidos, en orden. */
    seleccionInicial: number[];
    patronesReferencia: PatronReferenciaOption[];
    error?: string;
};

/**
 * Trazabilidad de la calibración: se elige un patrón de referencia y se agrega a una tabla
 * con sus datos y su certificado vigente (lo mismo que saldrá en el certificado), para
 * confirmar que es el equipo correcto. Cada fila viaja como `trazabilidad[]`.
 */
export default function TrazabilidadCalibracionField({
    seleccionInicial,
    patronesReferencia,
    error,
}: Props) {
    const [seleccion, setSeleccion] = useState(seleccionInicial);
    const [elegido, setElegido] = useState('');

    const patronesPorId = new Map(
        patronesReferencia.map((patron) => [patron.id, patron]),
    );
    const filas = seleccion
        .map((id) => patronesPorId.get(id))
        .filter((patron) => patron !== undefined);
    const disponibles = patronesReferencia.filter(
        (patron) => !seleccion.includes(patron.id),
    );

    const agregar = () => {
        const id = Number(elegido);

        if (id && !seleccion.includes(id)) {
            setSeleccion((actual) => [...actual, id]);
        }

        setElegido('');
    };

    return (
        <div className="grid gap-3">
            <div className="grid gap-2">
                <Label
                    htmlFor="trazabilidad_patron"
                    className="text-xs text-muted-foreground"
                >
                    Patrones de referencia (opcional)
                </Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                    <div className="min-w-0 flex-1">
                        <Combobox
                            id="trazabilidad_patron"
                            value={elegido}
                            onValueChange={setElegido}
                            options={disponibles.map((patron) => ({
                                id: patron.id,
                                label: patron.nombre,
                            }))}
                            placeholder={
                                disponibles.length > 0
                                    ? 'Selecciona un patrón de referencia'
                                    : 'No hay más patrones para agregar'
                            }
                            searchPlaceholder="Buscar patrón..."
                            emptyMessage="No hay equipos marcados como patrón de referencia."
                            disabled={disponibles.length === 0}
                        />
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        onClick={agregar}
                        disabled={!elegido}
                        data-test="trazabilidad-agregar"
                    >
                        <Plus /> Agregar
                    </Button>
                </div>
            </div>

            {/* Lo que viaja con el formulario: un valor por patrón agregado. */}
            {seleccion.map((id) => (
                <input
                    key={id}
                    type="hidden"
                    name="trazabilidad[]"
                    value={id}
                />
            ))}

            <div className="overflow-x-auto rounded-md border">
                <table
                    className="w-full text-sm"
                    data-test="trazabilidad-tabla"
                >
                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                        <tr>
                            <th className="px-3 py-2 text-left font-medium">
                                ID
                            </th>
                            <th className="px-3 py-2 text-left font-medium">
                                Descripción
                            </th>
                            <th className="px-3 py-2 text-left font-medium">
                                Modelo
                            </th>
                            <th className="px-3 py-2 text-left font-medium">
                                N° de serie
                            </th>
                            <th className="px-3 py-2 text-left font-medium">
                                Vence calibración
                            </th>
                            <th className="px-3 py-2 text-left font-medium">
                                Certificado
                            </th>
                            <th className="px-3 py-2">
                                <span className="sr-only">Quitar</span>
                            </th>
                        </tr>
                    </thead>
                    <tbody>
                        {filas.length === 0 ? (
                            <tr>
                                <td
                                    colSpan={7}
                                    className="px-3 py-6 text-center text-muted-foreground"
                                >
                                    Aún no agregas patrones de referencia.
                                </td>
                            </tr>
                        ) : (
                            filas.map((patron) => (
                                <tr
                                    key={patron.id}
                                    className="border-t"
                                    data-test="trazabilidad-fila"
                                >
                                    <td className="px-3 py-2 font-medium">
                                        {patron.codigo}
                                        {!patron.activo ? (
                                            <Badge
                                                variant="secondary"
                                                className="ml-2"
                                            >
                                                Inactivo
                                            </Badge>
                                        ) : null}
                                    </td>
                                    <td className="px-3 py-2">
                                        {patron.descripcion}
                                    </td>
                                    <td className="px-3 py-2">
                                        {patron.modelo}
                                    </td>
                                    <td className="px-3 py-2">
                                        {patron.numero_serie}
                                    </td>
                                    <td className="px-3 py-2 whitespace-nowrap">
                                        {formatearFecha(
                                            patron.certificado?.vencimiento,
                                            '—',
                                        )}
                                    </td>
                                    <td className="px-3 py-2">
                                        {patron.certificado ? (
                                            <a
                                                href={patron.certificado.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 whitespace-nowrap text-blue-600 underline-offset-2 hover:underline dark:text-blue-400"
                                            >
                                                {patron.certificado.numero}
                                                <ExternalLink className="h-3 w-3" />
                                            </a>
                                        ) : (
                                            <span className="text-amber-600 dark:text-amber-400">
                                                Sin certificado
                                            </span>
                                        )}
                                    </td>
                                    <td className="px-3 py-2 text-right">
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() =>
                                                setSeleccion((actual) =>
                                                    actual.filter(
                                                        (id) =>
                                                            id !== patron.id,
                                                    ),
                                                )
                                            }
                                            aria-label={`Quitar ${patron.codigo}`}
                                            data-test="trazabilidad-quitar"
                                        >
                                            <Trash2 className="text-red-600" />
                                        </Button>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            <InputError message={error} />
        </div>
    );
}

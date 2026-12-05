import type { ReactNode } from 'react';
import EstadoCompraBadge from '@/components/compras/estado-compra-badge';
import TituloColumna from '@/components/titulo-columna';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { useIsMobile } from '@/hooks/use-mobile';
import { mostrarFecha } from '@/lib/fechas';
import type { Compra } from '@/types';

type Props = {
    compra: Compra | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const vacio = <span className="text-muted-foreground">—</span>;

function Dato({
    etiqueta,
    children,
}: {
    etiqueta: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-1">
            <Label className="text-xs text-muted-foreground">{etiqueta}</Label>
            <div className="text-sm">{children ?? vacio}</div>
        </div>
    );
}

function fecha(valor: string | null): ReactNode {
    return valor ? mostrarFecha(valor) : vacio;
}

function cantidad(valor: number | null): ReactNode {
    return valor === null ? vacio : valor;
}

/** Resumen de solo lectura de una compra: sus datos y lo solicitado y recibido de cada ítem. */
export default function VerCompraModal({ compra, open, onOpenChange }: Props) {
    const esMovil = useIsMobile();

    if (!compra) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-h-[90vh] overflow-y-auto sm:max-w-5xl"
                data-test="ver-compra-modal"
            >
                <DialogHeader>
                    <DialogTitle className="flex flex-wrap items-center gap-2">
                        Compra {compra.solped}
                        <EstadoCompraBadge estado={compra.estado_compra} />
                    </DialogTitle>
                    <DialogDescription>
                        Registrada el {mostrarFecha(compra.fecha)} · Solicitante{' '}
                        {compra.cod_solicitante}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Dato etiqueta="Solped">{compra.solped}</Dato>
                    <Dato etiqueta="Liberación de la Solped">
                        {fecha(compra.fecha_liberacion_solped)}
                    </Dato>
                    <Dato etiqueta="Número de OC">
                        {compra.numero_oc ?? vacio}
                    </Dato>
                    <Dato etiqueta="Liberación de la OC">
                        {fecha(compra.fecha_liberacion_oc)}
                    </Dato>
                    <Dato etiqueta="Código del solicitante">
                        {compra.cod_solicitante}
                    </Dato>
                    <Dato etiqueta="Nota de ingreso">
                        {compra.nota_ingreso ?? vacio}
                    </Dato>
                    <Dato etiqueta="Fecha estimada de entrega">
                        {fecha(compra.fecha_estimada_entrega)}
                    </Dato>
                    <Dato etiqueta="Fecha de recepción">
                        {fecha(compra.fecha_recepcion)}
                    </Dato>
                </div>

                <div className="grid min-w-0 gap-2">
                    <Label>Ítems</Label>

                    {esMovil ? (
                        <ul className="grid gap-3" data-test="ver-compra-items">
                            {compra.detalles.map((detalle) => (
                                <li
                                    key={detalle.id}
                                    className="grid gap-3 rounded-lg border p-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <span className="text-sm">
                                            <span className="text-muted-foreground tabular-nums">
                                                #{detalle.indice}
                                            </span>{' '}
                                            <span className="font-medium">
                                                {detalle.item_codigo} ·{' '}
                                                {detalle.item_nombre}
                                            </span>
                                        </span>
                                        <EstadoCompraBadge
                                            estado={detalle.estado_item}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <Dato etiqueta="Cant. solicitada">
                                            {detalle.cantidad_solicitada}
                                        </Dato>
                                        <Dato etiqueta="Cant. recibida">
                                            {cantidad(
                                                detalle.cantidad_recibida,
                                            )}
                                        </Dato>
                                        <Dato etiqueta="Número OC">
                                            {detalle.numero_oc ?? '—'}
                                        </Dato>
                                        <Dato etiqueta="Liberación OC">
                                            {fecha(detalle.fecha_liberacion_oc)}
                                        </Dato>
                                        <Dato etiqueta="Nota de ingreso">
                                            {detalle.nota_ingreso ?? '—'}
                                        </Dato>
                                        <Dato etiqueta="Fecha estimada">
                                            {fecha(
                                                detalle.fecha_estimada_entrega,
                                            )}
                                        </Dato>
                                        <Dato etiqueta="Fecha recepción">
                                            {fecha(detalle.fecha_recepcion)}
                                        </Dato>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <div className="overflow-x-auto rounded-lg border">
                            <table
                                className="w-full text-xs"
                                data-test="ver-compra-items"
                            >
                                <thead className="bg-muted/50 text-left text-muted-foreground">
                                    <tr>
                                        <th className="w-12 px-3 py-2 font-medium">
                                            #
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Ítem" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Cant. solicitada" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Cant. recibida" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Número OC" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Liberación OC" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Nota de ingreso" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Fecha estimada" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Fecha recepción" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Estado" />
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {compra.detalles.map((detalle) => (
                                        <tr key={detalle.id}>
                                            <td className="px-3 py-2 text-muted-foreground tabular-nums">
                                                {detalle.indice}
                                            </td>
                                            <td className="px-3 py-2">
                                                <span className="font-medium">
                                                    {detalle.item_nombre}
                                                </span>
                                                <span className="block text-muted-foreground">
                                                    {detalle.item_codigo}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 tabular-nums">
                                                {detalle.cantidad_solicitada}
                                            </td>
                                            <td className="px-3 py-2 tabular-nums">
                                                {cantidad(
                                                    detalle.cantidad_recibida,
                                                )}
                                            </td>
                                            <td className="px-3 py-2">
                                                {detalle.numero_oc ?? '—'}
                                            </td>
                                            <td className="px-3 py-2">
                                                {fecha(
                                                    detalle.fecha_liberacion_oc,
                                                )}
                                            </td>
                                            <td className="px-3 py-2">
                                                {detalle.nota_ingreso ?? '—'}
                                            </td>
                                            <td className="px-3 py-2">
                                                {fecha(
                                                    detalle.fecha_estimada_entrega,
                                                )}
                                            </td>
                                            <td className="px-3 py-2">
                                                {fecha(detalle.fecha_recepcion)}
                                            </td>
                                            <td className="px-3 py-2">
                                                <EstadoCompraBadge
                                                    estado={detalle.estado_item}
                                                />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                <DialogFooter>
                    <DialogClose asChild>
                        <Button type="button" variant="secondary">
                            Cerrar
                        </Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}

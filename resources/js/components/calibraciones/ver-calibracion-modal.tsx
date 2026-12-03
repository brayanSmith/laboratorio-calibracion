import {
    CheckCircle2,
    ExternalLink,
    Printer,
    QrCode,
    XCircle,
} from 'lucide-react';
import type { ReactNode } from 'react';
import {
    certificado,
    etiqueta,
} from '@/actions/App/Modules/Calibraciones/Http/Controllers/CalibracionController';
import { Badge } from '@/components/ui/badge';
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
import { colorEstadoCalibracion } from '@/lib/estados-calibracion';
import type { Calibracion } from '@/types';
import { mostrarFecha } from '@/lib/fechas';
import TituloColumna from '@/components/titulo-columna';

type Props = {
    calibracion: Calibracion | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

const etiquetasEstado: Record<string, string> = {
    PENDIENTE: 'Pendiente',
    EN_PROCESO: 'En proceso',
    FINALIZADO: 'Finalizado',
    DEVOLVER_MANTENIMIENTO: 'Devolver a mantenimiento',
    FUERA_DE_SERVICIO: 'Fuera de servicio',
};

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
            <div className="text-sm">{mostrarFecha(children)}</div>
        </div>
    );
}

const vacio = <span className="text-muted-foreground">—</span>;

/**
 * Resumen de solo lectura de una calibración ya realizada: sus datos y la tabla de
 * resultados de la medición.
 */
export default function VerCalibracionModal({
    calibracion,
    open,
    onOpenChange,
}: Props) {
    if (!calibracion) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="max-h-[90vh] overflow-y-auto sm:max-w-4xl"
                data-test="ver-calibracion-modal"
            >
                <DialogHeader>
                    <DialogTitle>Detalle de la calibración</DialogTitle>
                    <DialogDescription>
                        {calibracion.equipo.codigo} ·{' '}
                        {calibracion.equipo.tipo_equipo.nombre} ·{' '}
                        {calibracion.equipo.modelo}
                        {calibracion.equipo.cliente
                            ? ` · ${calibracion.equipo.cliente.nombre}`
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                <div className="grid gap-4 sm:grid-cols-3">
                    <Dato etiqueta="Estado">
                        <Badge
                            className={
                                colorEstadoCalibracion[
                                    calibracion.estado_calibracion
                                ]
                            }
                        >
                            {etiquetasEstado[calibracion.estado_calibracion] ??
                                calibracion.estado_calibracion}
                        </Badge>
                    </Dato>
                    <Dato etiqueta="Resultado de la calibración">
                        {calibracion.resultado_calibracion === null ? (
                            vacio
                        ) : (
                            <Badge
                                className={
                                    calibracion.resultado_calibracion
                                        ? '!border-transparent !bg-emerald-500 !text-white'
                                        : '!border-transparent !bg-red-500 !text-white'
                                }
                            >
                                {calibracion.resultado_calibracion
                                    ? 'Cumple'
                                    : 'No cumple'}
                            </Badge>
                        )}
                    </Dato>
                    <Dato etiqueta="Fecha de calibración">
                        {calibracion.fecha_calibracion}
                    </Dato>
                    <Dato etiqueta="Técnico">{calibracion.tecnico_nombre}</Dato>
                    <Dato etiqueta="Orden de trabajo">
                        {calibracion.orden_trabajo_codigo}
                    </Dato>
                    <Dato etiqueta="Laboratorio">
                        {calibracion.laboratorio_nombre ?? vacio}
                    </Dato>
                    <Dato etiqueta="Solicitante">
                        {calibracion.solicitante_nombre ?? vacio}
                    </Dato>
                    <Dato etiqueta="Procedimiento">
                        {calibracion.procedimiento_nombre ?? vacio}
                    </Dato>
                    <Dato etiqueta="Temperatura">
                        {calibracion.temperatura ?? vacio}
                    </Dato>
                    <Dato etiqueta="Humedad">
                        {calibracion.humedad ?? vacio}
                    </Dato>
                    <Dato etiqueta="Ajustes requeridos">
                        {calibracion.ajustes_requeridos ? 'Sí' : 'No'}
                    </Dato>
                    <Dato etiqueta="Firmado">
                        {calibracion.firmado ? 'Sí' : 'No'}
                    </Dato>
                    <Dato etiqueta="Novedad">
                        {calibracion.novedad_nombre ?? 'Sin novedad'}
                    </Dato>
                </div>

                <div
                    className="space-y-2"
                    data-test="ver-calibracion-trazabilidad"
                >
                    <Label>Trazabilidad</Label>

                    {calibracion.patrones_trazabilidad.length > 0 ? (
                        <div className="overflow-x-auto rounded-lg border">
                            <table className="w-full text-xs">
                                <thead className="bg-muted/50 text-left text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="ID" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Descripción" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Modelo" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="N° de serie" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Vence calibración" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Certificado" />
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {calibracion.patrones_trazabilidad.map(
                                        (patron) => (
                                            <tr key={patron.id}>
                                                <td className="px-3 py-2 font-medium">
                                                    {patron.codigo}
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
                                                    {mostrarFecha(
                                                        patron.certificado
                                                            ?.vencimiento ??
                                                            '—',
                                                    )}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {patron.certificado ? (
                                                        <a
                                                            href={
                                                                patron
                                                                    .certificado
                                                                    .url
                                                            }
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className="inline-flex items-center gap-1 whitespace-nowrap text-blue-600 underline-offset-2 hover:underline dark:text-blue-400"
                                                        >
                                                            {
                                                                patron
                                                                    .certificado
                                                                    .numero
                                                            }
                                                            <ExternalLink className="h-3 w-3" />
                                                        </a>
                                                    ) : (
                                                        <span className="text-amber-600 dark:text-amber-400">
                                                            Sin certificado
                                                        </span>
                                                    )}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            No se registraron patrones de referencia.
                        </p>
                    )}
                </div>

                <div className="space-y-2">
                    <Label>Resultados</Label>

                    {calibracion.detalles_medicion.length > 0 ? (
                        <div className="overflow-x-auto rounded-lg border">
                            <table className="w-full text-xs">
                                <thead className="bg-muted/50 text-left text-muted-foreground">
                                    <tr>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Valor de referencia" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Valor del instrumento" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Error encontrado" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="EMP" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Incertidumbre" />
                                        </th>
                                        <th className="px-3 py-2 font-medium">
                                            <TituloColumna titulo="Resultado" />
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y">
                                    {calibracion.detalles_medicion.map(
                                        (detalle) => (
                                            <tr key={detalle.id}>
                                                <td className="px-3 py-2">
                                                    {detalle.valor_referencia}{' '}
                                                    {detalle.unidad_simbolo}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {detalle.valor_instrumento ??
                                                        '—'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {detalle.error_encontrado ??
                                                        '—'}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {detalle.emp}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {detalle.incertidumbre}
                                                </td>
                                                <td className="px-3 py-2">
                                                    {detalle.resultado_calibracion ===
                                                    'APROBADO' ? (
                                                        <CheckCircle2
                                                            className="h-4 w-4 text-emerald-500"
                                                            aria-label="Cumple"
                                                            data-test="detalle-resultado-aprobado"
                                                        >
                                                            <title>
                                                                Cumple
                                                            </title>
                                                        </CheckCircle2>
                                                    ) : detalle.resultado_calibracion ===
                                                      'NO_APROBADO' ? (
                                                        <XCircle
                                                            className="h-4 w-4 text-red-500"
                                                            aria-label="No cumple"
                                                            data-test="detalle-resultado-no-aprobado"
                                                        >
                                                            <title>
                                                                No cumple
                                                            </title>
                                                        </XCircle>
                                                    ) : (
                                                        '—'
                                                    )}
                                                </td>
                                            </tr>
                                        ),
                                    )}
                                </tbody>
                            </table>
                        </div>
                    ) : (
                        <p className="text-sm text-muted-foreground">
                            Esta calibración no tiene filas de resultados.
                        </p>
                    )}
                </div>

                <DialogFooter className="gap-2">
                    {calibracion.estado_calibracion === 'FINALIZADO' ? (
                        <Button variant="outline" asChild>
                            <a
                                href={certificado.url(calibracion.id)}
                                target="_blank"
                                rel="noreferrer"
                                data-test="imprimir-certificado-button"
                            >
                                <Printer className="h-4 w-4" /> Imprimir
                                certificado
                            </a>
                        </Button>
                    ) : null}
                    {calibracion.estado_calibracion === 'FINALIZADO' &&
                    calibracion.equipo.tipo_equipo.tipo_mantenimiento ===
                        'A' ? (
                        <Button variant="outline" asChild>
                            <a
                                href={etiqueta.url(calibracion.id)}
                                target="_blank"
                                rel="noreferrer"
                                data-test="imprimir-etiqueta-button"
                            >
                                <QrCode className="h-4 w-4" /> Imprimir etiqueta
                            </a>
                        </Button>
                    ) : null}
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

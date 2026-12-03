import { Form, useHttp } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import {
    equiposListos,
    store,
} from '@/actions/App/Modules/OrdenesTrabajo/Http/Controllers/OrdenTrabajoController';
import Combobox from '@/components/combobox';
import EquipoAgendarResumen from '@/components/ordenes-trabajo/equipo-agendar-resumen';
import FechaProgramadaField from '@/components/ordenes-trabajo/fecha-programada-field';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import CargandoContenido from '@/components/cargando-contenido';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { usePermissions } from '@/hooks/use-permissions';
import { hoyLocal } from '@/lib/plazo-servicio';
import type { EquipoListoParaMantenimientoItem, IngresoOption } from '@/types';

type Props = {
    tecnicos: IngresoOption[];
    empresasTerceras: IngresoOption[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

function toComboboxOptions(options: IngresoOption[]) {
    return options.map((option) => ({ id: option.id, label: option.nombre }));
}

/**
 * Revisa los equipos ya recibidos (ingresados) que aún no tienen una orden de trabajo,
 * y permite marcar cuáles quedan listos para mantenimiento y si ese mantenimiento (y,
 * con él, la calibración) se asigna a un tercero. Solo se crea una orden de trabajo por cada equipo marcado como
 * listo; el resto queda igual para revisarlo después, la próxima vez que se abra esta
 * modal.
 */
export default function AgendarMantenimientoModal({
    tecnicos,
    empresasTerceras,
    open,
    onOpenChange,
}: Props) {
    const {
        get,
        response,
        processing: cargando,
    } = useHttp<Record<string, never>, EquipoListoParaMantenimientoItem[]>();

    useEffect(() => {
        if (open) {
            void get(equiposListos().url);
        }
        // Solo se vuelve a cargar cada vez que la modal se abre.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [open]);

    const equipos = response ?? [];

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
                <Form
                    {...store.form()}
                    className="space-y-6"
                    onSuccess={() => onOpenChange(false)}
                >
                    {({ errors, processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle>Agendar mantenimiento</DialogTitle>
                                <DialogDescription>
                                    Marca los equipos recibidos que quedan
                                    listos para mantenimiento.
                                </DialogDescription>
                            </DialogHeader>

                            {cargando ? (
                                <CargandoContenido />
                            ) : equipos.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    No hay equipos recibidos pendientes de
                                    agendar mantenimiento.
                                </p>
                            ) : (
                                <ul
                                    className="divide-y rounded-lg border bg-background"
                                    data-test="equipos-listos-list"
                                >
                                    {equipos.map((item) => (
                                        <EquipoListoItem
                                            key={item.id}
                                            item={item}
                                            tecnicos={tecnicos}
                                            empresasTerceras={empresasTerceras}
                                            errors={errors}
                                        />
                                    ))}
                                </ul>
                            )}

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>

                                <Button
                                    type="submit"
                                    disabled={equipos.length === 0}
                                    loading={processing}
                                    data-test="agendar-mantenimiento-submit"
                                >
                                    Guardar
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

type EquipoListoItemProps = {
    item: EquipoListoParaMantenimientoItem;
    tecnicos: IngresoOption[];
    empresasTerceras: IngresoOption[];
    errors: Partial<Record<string, string>>;
};

function EquipoListoItem({
    item,
    tecnicos,
    empresasTerceras,
    errors,
}: EquipoListoItemProps) {
    const [listoParaMantenimiento, setListoParaMantenimiento] = useState(false);
    const [mantenimientoAsignadoTercero, setMantenimientoAsignadoTercero] =
        useState(false);
    const [calibracionAsignadaTercero, setCalibracionAsignadaTercero] =
        useState(false);
    const [tecnicoId, setTecnicoId] = useState('');
    const [empresaTerceroId, setEmpresaTerceroId] = useState('');
    // Solped y OB del servicio de tercero: los conoce quien agenda, así que se piden aquí.
    const [codigoCompra, setCodigoCompra] = useState('');
    const [codigoDespacho, setCodigoDespacho] = useState('');
    const [fechaProgramada, setFechaProgramada] = useState(hoyLocal);
    const { can } = usePermissions();
    const canTerceros = can('mantenimientos.terceros');
    // La calibración de tercero solo se asigna aquí junto con el mantenimiento de tercero:
    // al finalizar este, el equipo pasa a calibración con el mismo laboratorio.
    const canCalibracionTercero =
        can('calibraciones.terceros') && item.requiere_calibracion;

    const prefijo = `equipos_listos.${item.id}`;

    return (
        <li className="space-y-2 px-3 py-2" data-test="equipo-listo-item">
            <EquipoAgendarResumen equipo={item.equipo}>
                {item.devolucion ? (
                    <Badge
                        className="!border-transparent !bg-amber-500 !text-white"
                        data-test="equipo-devolucion-badge"
                    >
                        Por devolución
                    </Badge>
                ) : null}
            </EquipoAgendarResumen>

            <div className="flex items-center gap-2">
                <Checkbox
                    id={`listo-para-mantenimiento-${item.id}`}
                    checked={listoParaMantenimiento}
                    onCheckedChange={(checked) => {
                        const marcado = checked === true;

                        setListoParaMantenimiento(marcado);

                        if (!marcado) {
                            setMantenimientoAsignadoTercero(false);
                            setCalibracionAsignadaTercero(false);
                        }
                    }}
                    data-test="listo-para-mantenimiento-checkbox"
                />
                <Label
                    htmlFor={`listo-para-mantenimiento-${item.id}`}
                    className="text-sm font-normal"
                >
                    Listo para mantenimiento
                </Label>
            </div>

            {canTerceros ? (
                <div className="flex items-center gap-2">
                    <Checkbox
                        id={`mantenimiento-asignado-tercero-${item.id}`}
                        checked={mantenimientoAsignadoTercero}
                        disabled={!listoParaMantenimiento}
                        onCheckedChange={(checked) => {
                            const marcado = checked === true;

                            setMantenimientoAsignadoTercero(marcado);

                            if (!marcado) {
                                setCalibracionAsignadaTercero(false);
                            }
                        }}
                        data-test="mantenimiento-asignado-tercero-checkbox"
                    />
                    <Label
                        htmlFor={`mantenimiento-asignado-tercero-${item.id}`}
                        className="text-sm font-normal"
                    >
                        Mantenimiento asignado a tercero
                    </Label>
                </div>
            ) : null}

            {canTerceros && canCalibracionTercero ? (
                <div className="flex items-center gap-2">
                    <Checkbox
                        id={`calibracion-asignada-tercero-${item.id}`}
                        checked={calibracionAsignadaTercero}
                        disabled={!mantenimientoAsignadoTercero}
                        onCheckedChange={(checked) =>
                            setCalibracionAsignadaTercero(checked === true)
                        }
                        data-test="calibracion-asignada-tercero-checkbox"
                    />
                    <Label
                        htmlFor={`calibracion-asignada-tercero-${item.id}`}
                        className="text-sm font-normal"
                    >
                        Calibración asignada a tercero
                    </Label>
                </div>
            ) : null}

            <InputError
                message={errors[`${prefijo}.calibracion_asignado_tercero`]}
            />

            <InputError message={errors[`${prefijo}.id`]} />

            {listoParaMantenimiento ? (
                <div className="grid gap-2 rounded-md bg-muted/40 p-2">
                    {/* Fecha y técnico (o laboratorio) en una misma fila, para ocupar menos espacio. */}
                    <div className="grid gap-2 sm:grid-cols-[11rem_1fr] sm:items-start">
                        <FechaProgramadaField
                            id={`fecha-programada-${item.id}`}
                            name={`equipos_listos[${item.id}][fecha_programada]`}
                            value={fechaProgramada}
                            onChange={setFechaProgramada}
                            error={errors[`${prefijo}.fecha_programada`]}
                        />

                        {mantenimientoAsignadoTercero ? (
                            <div className="grid gap-1">
                                <Label
                                    htmlFor={`empresa-tercero-${item.id}`}
                                    className="text-xs"
                                >
                                    Laboratorio tercero
                                </Label>
                                <Combobox
                                    id={`empresa-tercero-${item.id}`}
                                    value={empresaTerceroId}
                                    onValueChange={setEmpresaTerceroId}
                                    options={toComboboxOptions(
                                        empresasTerceras,
                                    )}
                                    placeholder="Selecciona un laboratorio"
                                    searchPlaceholder="Buscar laboratorio..."
                                />
                                <InputError
                                    message={
                                        errors[`${prefijo}.empresa_tercero_id`]
                                    }
                                />
                            </div>
                        ) : (
                            <div className="grid gap-1">
                                <Label
                                    htmlFor={`tecnico-${item.id}`}
                                    className="text-xs"
                                >
                                    Técnico
                                </Label>
                                <Combobox
                                    id={`tecnico-${item.id}`}
                                    value={tecnicoId}
                                    onValueChange={setTecnicoId}
                                    options={toComboboxOptions(tecnicos)}
                                    placeholder="Selecciona un técnico"
                                    searchPlaceholder="Buscar técnico..."
                                />
                                <InputError
                                    message={errors[`${prefijo}.tecnico_id`]}
                                />
                            </div>
                        )}
                    </div>

                    {mantenimientoAsignadoTercero ? (
                        <div className="grid gap-2 sm:grid-cols-2">
                            <div className="grid gap-1">
                                <Label
                                    htmlFor={`codigo-compra-${item.id}`}
                                    className="text-xs"
                                >
                                    Solped
                                </Label>
                                <Input
                                    id={`codigo-compra-${item.id}`}
                                    value={codigoCompra}
                                    onChange={(event) =>
                                        setCodigoCompra(event.target.value)
                                    }
                                    maxLength={50}
                                    placeholder="Opcional"
                                    data-test="agendar-codigo-compra"
                                />
                                <InputError
                                    message={errors[`${prefijo}.codigo_compra`]}
                                />
                            </div>
                            <div className="grid gap-1">
                                <Label
                                    htmlFor={`codigo-despacho-${item.id}`}
                                    className="text-xs"
                                >
                                    OB
                                </Label>
                                <Input
                                    id={`codigo-despacho-${item.id}`}
                                    value={codigoDespacho}
                                    onChange={(event) =>
                                        setCodigoDespacho(event.target.value)
                                    }
                                    maxLength={50}
                                    placeholder="Opcional"
                                    data-test="agendar-codigo-despacho"
                                />
                                <InputError
                                    message={
                                        errors[`${prefijo}.codigo_despacho`]
                                    }
                                />
                            </div>
                        </div>
                    ) : null}
                </div>
            ) : null}

            {listoParaMantenimiento ? (
                <>
                    <input
                        type="hidden"
                        name={`equipos_listos[${item.id}][listo_para_mantenimiento]`}
                        value="1"
                    />
                    <input
                        type="hidden"
                        name={`equipos_listos[${item.id}][mantenimiento_asignado_tercero]`}
                        value={mantenimientoAsignadoTercero ? '1' : '0'}
                    />
                    <input
                        type="hidden"
                        name={`equipos_listos[${item.id}][calibracion_asignado_tercero]`}
                        value={calibracionAsignadaTercero ? '1' : '0'}
                    />
                    {mantenimientoAsignadoTercero ? (
                        <>
                            <input
                                type="hidden"
                                name={`equipos_listos[${item.id}][empresa_tercero_id]`}
                                value={empresaTerceroId}
                            />
                            <input
                                type="hidden"
                                name={`equipos_listos[${item.id}][codigo_compra]`}
                                value={codigoCompra}
                            />
                            <input
                                type="hidden"
                                name={`equipos_listos[${item.id}][codigo_despacho]`}
                                value={codigoDespacho}
                            />
                        </>
                    ) : (
                        <input
                            type="hidden"
                            name={`equipos_listos[${item.id}][tecnico_id]`}
                            value={tecnicoId}
                        />
                    )}
                </>
            ) : null}
        </li>
    );
}

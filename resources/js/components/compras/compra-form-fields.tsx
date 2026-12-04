import { CalendarCheck, ListChecks, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import Combobox from '@/components/combobox';
import EstadoCompraBadge from '@/components/compras/estado-compra-badge';
import InputError from '@/components/input-error';
import TituloColumna from '@/components/titulo-columna';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useIsMobile } from '@/hooks/use-mobile';
import type { Compra, CompraItemOption, EstadoCompra } from '@/types';

type Props = {
    /** Sin compra es el registro: solo la Solped, el solicitante, la fecha estimada y
     * los ítems. Con compra se edita y se piden también la OC y lo recibido. */
    compra?: Compra | null;
    items: CompraItemOption[];
    errors: Partial<Record<string, string>>;
};

type Fila = {
    /** Clave estable para React; el id solo existe en los ítems ya guardados. */
    clave: string;
    id: number | null;
    item_id: string;
    cantidad_solicitada: string;
    fecha_estimada_entrega: string;
    cantidad_recibida: string;
    nota_ingreso: string;
    fecha_recepcion: string;
    estado_item: EstadoCompra | null;
};

type Columna =
    | 'posicion'
    | 'item'
    | 'solicitada'
    | 'estimada'
    | 'recibida'
    | 'nota'
    | 'recepcion'
    | 'estado'
    | 'quitar';

/** Campos de cada fila que tienen error propio, en el orden en que se muestran. */
const camposFila: Record<string, string> = {
    id: 'Ítem',
    item_id: 'Ítem',
    cantidad_solicitada: 'Cantidad solicitada',
    fecha_estimada_entrega: 'Fecha estimada',
    cantidad_recibida: 'Cantidad recibida',
    nota_ingreso: 'Nota de ingreso',
    fecha_recepcion: 'Fecha de recepción',
};

/** Ancho fijo de cada columna, en píxeles; el del ítem es su mínimo (ocupa lo que sobre). */
const anchos: Record<Columna, number> = {
    posicion: 50,
    item: 240,
    solicitada: 110,
    estimada: 130,
    recibida: 110,
    nota: 120,
    recepcion: 130,
    estado: 140,
    quitar: 44,
};

const inputClassName =
    'h-7 w-full rounded-none border-0 bg-transparent p-1 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-primary focus-visible:ring-inset';

let siguienteClave = 0;

function filaVacia(fechaEstimada = '', notaIngreso = ''): Fila {
    siguienteClave++;

    return {
        clave: `nueva-${siguienteClave}`,
        id: null,
        item_id: '',
        cantidad_solicitada: '',
        fecha_estimada_entrega: fechaEstimada,
        cantidad_recibida: '',
        nota_ingreso: notaIngreso,
        fecha_recepcion: '',
        estado_item: null,
    };
}

function filasIniciales(compra?: Compra | null): Fila[] {
    if (!compra || compra.detalles.length === 0) {
        return [filaVacia()];
    }

    return compra.detalles.map((detalle) => ({
        clave: `detalle-${detalle.id}`,
        id: detalle.id,
        item_id: String(detalle.item_id),
        cantidad_solicitada: String(detalle.cantidad_solicitada),
        fecha_estimada_entrega: detalle.fecha_estimada_entrega ?? '',
        // Lo que aún no se recibe se propone igual a lo solicitado.
        cantidad_recibida: String(
            detalle.cantidad_recibida ?? detalle.cantidad_solicitada,
        ),
        // Y la nota de ingreso, la de la compra.
        nota_ingreso: detalle.nota_ingreso ?? compra.nota_ingreso ?? '',
        fecha_recepcion: detalle.fecha_recepcion ?? '',
        estado_item: detalle.estado_item,
    }));
}

function Obligatorio() {
    return <span className="text-destructive">*</span>;
}

/** Un campo del ítem en su tarjeta (pantallas pequeñas), con su etiqueta encima. */
function CampoTarjeta({
    etiqueta,
    obligatorio = false,
    children,
}: {
    etiqueta: string;
    obligatorio?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="grid min-w-0 gap-1">
            <span className="text-xs text-muted-foreground">
                {etiqueta} {obligatorio ? <Obligatorio /> : null}
            </span>
            {children}
        </div>
    );
}

/**
 * Campos de una compra. Al registrarla solo se piden la Solped (y su liberación), el
 * solicitante, la fecha estimada de entrega y los ítems; al editarla, también la OC, la
 * nota de ingreso y lo recibido de cada ítem (esto último solo cuando ya hay OC). Los
 * ítems se editan en una tabla, como los resultados de una calibración; el estado lo
 * calcula el servidor al guardar.
 */
export default function CompraFormFields({ compra, items, errors }: Props) {
    const editando = Boolean(compra);
    const esMovil = useIsMobile();
    const [filas, setFilas] = useState<Fila[]>(() => filasIniciales(compra));
    const [solpedLiberada, setSolpedLiberada] = useState(
        compra?.fecha_liberacion_solped ?? '',
    );
    const [fechaEstimada, setFechaEstimada] = useState(
        compra?.fecha_estimada_entrega ?? '',
    );
    const [numeroOc, setNumeroOc] = useState(compra?.numero_oc ?? '');
    const [ocLiberada, setOcLiberada] = useState(
        compra?.fecha_liberacion_oc ?? '',
    );
    const [notaIngreso, setNotaIngreso] = useState(compra?.nota_ingreso ?? '');
    const [fechaRecepcion, setFechaRecepcion] = useState(
        compra?.fecha_recepcion ?? '',
    );
    // La fecha estimada de entrega y la OC aparecen cuando la Solped ya está liberada.
    const conSolpedLiberada = solpedLiberada !== '';
    const conOc = editando && conSolpedLiberada && numeroOc.trim() !== '';
    // La nota de ingreso y la recepción aparecen cuando la OC ya está liberada; lo
    // recibido de cada ítem, cuando además hay nota de ingreso.
    const conOcLiberada = conOc && ocLiberada !== '';
    const conRecepcion = conOcLiberada && notaIngreso.trim() !== '';

    const columnas: {
        clave: Columna;
        titulo: string;
        obligatorio?: boolean;
    }[] = [
        { clave: 'posicion', titulo: '#' },
        { clave: 'item', titulo: 'Ítem', obligatorio: true },
        {
            clave: 'solicitada',
            titulo: 'Cant. solicitada',
            obligatorio: true,
        },
        ...(conSolpedLiberada
            ? [{ clave: 'estimada' as const, titulo: 'Fecha estimada' }]
            : []),
        ...(conRecepcion
            ? [
                  { clave: 'recibida' as const, titulo: 'Cant. recibida' },
                  { clave: 'nota' as const, titulo: 'Nota ingreso' },
                  {
                      clave: 'recepcion' as const,
                      titulo: 'Fecha recepción',
                  },
              ]
            : []),
        ...(editando ? [{ clave: 'estado' as const, titulo: 'Estado' }] : []),
        { clave: 'quitar', titulo: '' },
    ];
    // Debajo de este ancho la tabla se desplaza horizontalmente en vez de apretarse.
    const anchoMinimo = columnas.reduce(
        (total, columna) => total + anchos[columna.clave],
        0,
    );

    const opcionesItems = items.map((item) => ({
        id: item.id,
        label: `${item.codigo} · ${item.nombre}`,
    }));

    const actualizarFila = (clave: string, cambios: Partial<Fila>) => {
        setFilas((actuales) =>
            actuales.map((fila) =>
                fila.clave === clave ? { ...fila, ...cambios } : fila,
            ),
        );
    };

    const aplicarATodos = (
        campo: 'fecha_estimada_entrega' | 'nota_ingreso' | 'fecha_recepcion',
        valor: string,
    ) => {
        setFilas((actuales) =>
            actuales.map((fila) => ({ ...fila, [campo]: valor })),
        );
    };

    const quitarFila = (clave: string) => {
        setFilas((actuales) =>
            actuales.filter((actual) => actual.clave !== clave),
        );
    };

    /**
     * Los controles de un ítem, para ponerlos en la tabla (compactos) o en su tarjeta en
     * pantallas pequeñas. Solo se pinta uno de los dos, para no enviar los campos dos veces.
     */
    const controlesDe = (fila: Fila, indice: number, compacto: boolean) => {
        const nombre = (campo: string) => `detalles[${indice}][${campo}]`;
        const claseInput = compacto ? inputClassName : undefined;
        const cambiar =
            (campo: keyof Fila) =>
            (event: React.ChangeEvent<HTMLInputElement>) =>
                actualizarFila(fila.clave, { [campo]: event.target.value });

        return {
            id:
                fila.id !== null ? (
                    <input type="hidden" name={nombre('id')} value={fila.id} />
                ) : null,
            item: (
                <Combobox
                    id={`compra-item-${fila.clave}`}
                    name={nombre('item_id')}
                    value={fila.item_id}
                    onValueChange={(valor) =>
                        actualizarFila(fila.clave, { item_id: valor })
                    }
                    options={opcionesItems}
                    placeholder="Selecciona un ítem"
                    searchPlaceholder="Buscar ítem..."
                    emptyMessage="No hay ítems registrados."
                    className={
                        compacto
                            ? 'min-h-7 border-0 py-1 text-xs shadow-none'
                            : undefined
                    }
                />
            ),
            solicitada: (
                <Input
                    name={nombre('cantidad_solicitada')}
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={fila.cantidad_solicitada}
                    onChange={(event) => {
                        const solicitada = event.target.value;
                        // Mientras no se haya cambiado a mano, lo recibido sigue a lo
                        // solicitado.
                        const siguiendo =
                            fila.cantidad_recibida === '' ||
                            fila.cantidad_recibida === fila.cantidad_solicitada;

                        actualizarFila(fila.clave, {
                            cantidad_solicitada: solicitada,
                            ...(siguiendo
                                ? { cantidad_recibida: solicitada }
                                : {}),
                        });
                    }}
                    aria-label="Cantidad solicitada"
                    className={claseInput}
                    required
                />
            ),
            estimada: (
                <Input
                    name={nombre('fecha_estimada_entrega')}
                    type="date"
                    value={fila.fecha_estimada_entrega}
                    onChange={cambiar('fecha_estimada_entrega')}
                    aria-label="Fecha estimada de entrega"
                    className={claseInput}
                />
            ),
            recibida: (
                <Input
                    name={nombre('cantidad_recibida')}
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={fila.cantidad_recibida}
                    onChange={cambiar('cantidad_recibida')}
                    placeholder="Sin recibir"
                    aria-label="Cantidad recibida"
                    className={claseInput}
                    data-test="compra-cantidad-recibida"
                />
            ),
            nota: (
                <Input
                    name={nombre('nota_ingreso')}
                    value={fila.nota_ingreso}
                    onChange={cambiar('nota_ingreso')}
                    maxLength={50}
                    aria-label="Nota de ingreso del ítem"
                    className={claseInput}
                    data-test="compra-nota-ingreso-item"
                />
            ),
            recepcion: (
                <Input
                    name={nombre('fecha_recepcion')}
                    type="date"
                    value={fila.fecha_recepcion}
                    onChange={cambiar('fecha_recepcion')}
                    aria-label="Fecha de recepción"
                    className={claseInput}
                />
            ),
            estado: fila.estado_item ? (
                <EstadoCompraBadge estado={fila.estado_item} />
            ) : (
                <span className="text-xs text-muted-foreground">Nuevo</span>
            ),
            quitar: (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => quitarFila(fila.clave)}
                    disabled={filas.length === 1}
                    aria-label="Quitar ítem"
                    data-test="compra-quitar-item"
                >
                    <Trash2 className="text-red-600" />
                </Button>
            ),
        };
    };

    const erroresFilas = filas.flatMap((fila, indice) =>
        Object.entries(camposFila).flatMap(([campo, etiqueta]) => {
            const mensaje = errors[`detalles.${indice}.${campo}`];

            return mensaje
                ? [
                      {
                          clave: `${fila.clave}-${campo}`,
                          texto: `#${(indice + 1) * 10} · ${etiqueta}: ${mensaje}`,
                      },
                  ]
                : [];
        }),
    );

    return (
        <div className="grid min-w-0 gap-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="grid gap-2">
                    <Label htmlFor="solped">
                        Solped <Obligatorio />
                    </Label>
                    <Input
                        id="solped"
                        name="solped"
                        defaultValue={compra?.solped}
                        maxLength={50}
                        required
                    />
                    <InputError message={errors.solped} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="cod_solicitante">
                        Código del solicitante <Obligatorio />
                    </Label>
                    <Input
                        id="cod_solicitante"
                        name="cod_solicitante"
                        defaultValue={compra?.cod_solicitante}
                        maxLength={50}
                        required
                    />
                    <InputError message={errors.cod_solicitante} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="fecha_liberacion_solped">
                        Liberación de la Solped
                    </Label>
                    <Input
                        id="fecha_liberacion_solped"
                        name="fecha_liberacion_solped"
                        type="date"
                        value={solpedLiberada}
                        onChange={(event) =>
                            setSolpedLiberada(event.target.value)
                        }
                    />
                    <InputError message={errors.fecha_liberacion_solped} />
                </div>

                {conSolpedLiberada ? (
                    <div className="grid gap-2">
                        <Label htmlFor="fecha_estimada_entrega">
                            Fecha estimada de entrega
                        </Label>
                        <Input
                            id="fecha_estimada_entrega"
                            name="fecha_estimada_entrega"
                            type="date"
                            value={fechaEstimada}
                            onChange={(event) =>
                                setFechaEstimada(event.target.value)
                            }
                        />
                        <Button
                            type="button"
                            variant="link"
                            size="sm"
                            className="h-auto justify-start p-0 text-xs"
                            onClick={() =>
                                aplicarATodos(
                                    'fecha_estimada_entrega',
                                    fechaEstimada,
                                )
                            }
                            disabled={fechaEstimada === ''}
                            data-test="compra-fecha-a-todos"
                        >
                            <CalendarCheck className="h-3.5 w-3.5" /> Aplicar a
                            todos los ítems
                        </Button>
                        <InputError message={errors.fecha_estimada_entrega} />
                    </div>
                ) : null}

                {editando && conSolpedLiberada ? (
                    <>
                        <div className="grid gap-2">
                            <Label htmlFor="numero_oc">Número de OC</Label>
                            <Input
                                id="numero_oc"
                                name="numero_oc"
                                value={numeroOc}
                                onChange={(event) =>
                                    setNumeroOc(event.target.value)
                                }
                                maxLength={50}
                            />
                            <InputError message={errors.numero_oc} />
                        </div>

                        <div className="grid gap-2">
                            <Label htmlFor="fecha_liberacion_oc">
                                Liberación de la OC
                            </Label>
                            <Input
                                id="fecha_liberacion_oc"
                                name="fecha_liberacion_oc"
                                type="date"
                                value={ocLiberada}
                                onChange={(event) =>
                                    setOcLiberada(event.target.value)
                                }
                                disabled={!conOc}
                            />
                            <InputError message={errors.fecha_liberacion_oc} />
                        </div>

                        {conOcLiberada ? (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="nota_ingreso">
                                        Nota de ingreso
                                    </Label>
                                    <Input
                                        id="nota_ingreso"
                                        name="nota_ingreso"
                                        value={notaIngreso}
                                        onChange={(event) => {
                                            const nueva = event.target.value;
                                            // Los ítems que no se han cambiado a mano
                                            // siguen la nota de la compra.
                                            setFilas((actuales) =>
                                                actuales.map((fila) =>
                                                    fila.nota_ingreso ===
                                                    notaIngreso.trim()
                                                        ? {
                                                              ...fila,
                                                              nota_ingreso:
                                                                  nueva.trim(),
                                                          }
                                                        : fila,
                                                ),
                                            );
                                            setNotaIngreso(nueva);
                                        }}
                                        maxLength={50}
                                    />
                                    <Button
                                        type="button"
                                        variant="link"
                                        size="sm"
                                        className="h-auto justify-start p-0 text-xs"
                                        onClick={() =>
                                            aplicarATodos(
                                                'nota_ingreso',
                                                notaIngreso.trim(),
                                            )
                                        }
                                        disabled={notaIngreso.trim() === ''}
                                        data-test="compra-nota-ingreso-a-todos"
                                    >
                                        <ListChecks className="h-3.5 w-3.5" />{' '}
                                        Aplicar a todos los ítems
                                    </Button>
                                    <InputError message={errors.nota_ingreso} />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="fecha_recepcion">
                                        Fecha de recepción
                                    </Label>
                                    <Input
                                        id="fecha_recepcion"
                                        name="fecha_recepcion"
                                        type="date"
                                        value={fechaRecepcion}
                                        onChange={(event) =>
                                            setFechaRecepcion(
                                                event.target.value,
                                            )
                                        }
                                        disabled={!conRecepcion}
                                        title={
                                            conRecepcion
                                                ? undefined
                                                : 'Primero registra la nota de ingreso'
                                        }
                                    />
                                    <Button
                                        type="button"
                                        variant="link"
                                        size="sm"
                                        className="h-auto justify-start p-0 text-xs"
                                        onClick={() =>
                                            aplicarATodos(
                                                'fecha_recepcion',
                                                fechaRecepcion,
                                            )
                                        }
                                        disabled={
                                            !conRecepcion ||
                                            fechaRecepcion === ''
                                        }
                                        data-test="compra-fecha-recepcion-a-todos"
                                    >
                                        <CalendarCheck className="h-3.5 w-3.5" />{' '}
                                        Aplicar a todos los ítems
                                    </Button>
                                    <InputError
                                        message={errors.fecha_recepcion}
                                    />
                                </div>
                            </>
                        ) : null}
                    </>
                ) : null}
            </div>

            <div className="grid min-w-0 gap-2">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <Label>
                            Ítems <Obligatorio />
                        </Label>
                        <p className="text-xs text-muted-foreground">
                            {conRecepcion
                                ? 'Registra lo recibido de cada ítem: cuenta como entrada en su stock.'
                                : editando
                                  ? 'Lo recibido se registra cuando la compra tenga nota de ingreso.'
                                  : 'La OC y lo recibido se registran después, al editar la compra.'}
                        </p>
                    </div>
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                            setFilas((actuales) => [
                                ...actuales,
                                filaVacia(fechaEstimada, notaIngreso.trim()),
                            ])
                        }
                        data-test="compra-agregar-item"
                    >
                        <Plus /> Agregar ítem
                    </Button>
                </div>

                {esMovil ? (
                    <ul className="grid gap-3" data-test="compra-items">
                        {filas.map((fila, indice) => {
                            const controles = controlesDe(fila, indice, false);

                            return (
                                <li
                                    key={fila.clave}
                                    className="grid gap-3 rounded-lg border p-3"
                                    data-test="compra-item-fila"
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-medium tabular-nums">
                                            #{(indice + 1) * 10}
                                        </span>
                                        <div className="flex items-center gap-1">
                                            {editando ? controles.estado : null}
                                            {controles.quitar}
                                        </div>
                                    </div>
                                    {controles.id}
                                    <CampoTarjeta etiqueta="Ítem" obligatorio>
                                        {controles.item}
                                    </CampoTarjeta>
                                    <div className="grid grid-cols-2 gap-3">
                                        <CampoTarjeta
                                            etiqueta="Cant. solicitada"
                                            obligatorio
                                        >
                                            {controles.solicitada}
                                        </CampoTarjeta>
                                        {conSolpedLiberada ? (
                                            <CampoTarjeta etiqueta="Fecha estimada">
                                                {controles.estimada}
                                            </CampoTarjeta>
                                        ) : null}
                                        {conRecepcion ? (
                                            <>
                                                <CampoTarjeta etiqueta="Cant. recibida">
                                                    {controles.recibida}
                                                </CampoTarjeta>
                                                <CampoTarjeta etiqueta="Nota ingreso">
                                                    {controles.nota}
                                                </CampoTarjeta>
                                                <CampoTarjeta etiqueta="Fecha recepción">
                                                    {controles.recepcion}
                                                </CampoTarjeta>
                                            </>
                                        ) : null}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                ) : (
                    <div className="max-w-full min-w-0 overflow-x-auto rounded-lg border">
                        <table
                            className="w-full text-sm"
                            style={{
                                minWidth: anchoMinimo,
                                tableLayout: 'fixed',
                            }}
                        >
                            <colgroup>
                                {columnas.map((columna) => (
                                    <col
                                        key={columna.clave}
                                        // El ítem ocupa el espacio que sobre.
                                        style={
                                            columna.clave === 'item'
                                                ? undefined
                                                : {
                                                      width: anchos[
                                                          columna.clave
                                                      ],
                                                  }
                                        }
                                    />
                                ))}
                            </colgroup>
                            <thead className="bg-muted/50 text-left text-muted-foreground">
                                <tr>
                                    {columnas.map((columna) => (
                                        <th
                                            key={columna.clave}
                                            className="px-3 py-2 font-medium"
                                        >
                                            {columna.titulo ? (
                                                <>
                                                    <TituloColumna
                                                        titulo={columna.titulo}
                                                    />
                                                    {columna.obligatorio ? (
                                                        <>
                                                            {' '}
                                                            <Obligatorio />
                                                        </>
                                                    ) : null}
                                                </>
                                            ) : (
                                                <span className="sr-only">
                                                    Quitar
                                                </span>
                                            )}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody
                                className="divide-y"
                                data-test="compra-items"
                            >
                                {filas.map((fila, indice) => {
                                    const controles = controlesDe(
                                        fila,
                                        indice,
                                        true,
                                    );

                                    return (
                                        <tr
                                            key={fila.clave}
                                            data-test="compra-item-fila"
                                        >
                                            <td className="px-3 py-1 text-xs text-muted-foreground tabular-nums">
                                                {(indice + 1) * 10}
                                                {controles.id}
                                            </td>
                                            <td className="px-1 py-1">
                                                {controles.item}
                                            </td>
                                            <td className="px-1 py-1">
                                                {controles.solicitada}
                                            </td>
                                            {conSolpedLiberada ? (
                                                <td className="px-1 py-1">
                                                    {controles.estimada}
                                                </td>
                                            ) : null}
                                            {conRecepcion ? (
                                                <>
                                                    <td className="px-1 py-1">
                                                        {controles.recibida}
                                                    </td>
                                                    <td className="px-1 py-1">
                                                        {controles.nota}
                                                    </td>
                                                    <td className="px-1 py-1">
                                                        {controles.recepcion}
                                                    </td>
                                                </>
                                            ) : null}
                                            {editando ? (
                                                <td className="truncate px-3 py-1">
                                                    {controles.estado}
                                                </td>
                                            ) : null}
                                            <td className="px-1 py-1 text-right">
                                                {controles.quitar}
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                )}

                {erroresFilas.map((error) => (
                    <p key={error.clave} className="text-sm text-destructive">
                        {error.texto}
                    </p>
                ))}
                <InputError message={errors.detalles} />
            </div>
        </div>
    );
}

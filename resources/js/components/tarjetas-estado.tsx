import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';

/** Filtro de columna con el que la tarjeta abre la tabla (id de la columna y su valor). */
export type FiltroTarjeta = { id: string; value: unknown };

/** Tonos de las tarjetas, los mismos de las tarjetas del Dashboard. */
const TONOS = {
    sky: {
        tarjeta:
            'border-sky-200 bg-sky-100 text-sky-900 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-200',
        boton: 'bg-sky-600 text-white hover:bg-sky-700',
        anillo: 'ring-sky-500',
        casilla:
            'data-[state=checked]:border-sky-600 data-[state=checked]:bg-sky-600 data-[state=checked]:text-white',
    },
    amber: {
        tarjeta:
            'border-amber-200 bg-amber-100 text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200',
        boton: 'bg-amber-500 text-white hover:bg-amber-600',
        anillo: 'ring-amber-500',
        casilla:
            'data-[state=checked]:border-amber-500 data-[state=checked]:bg-amber-500 data-[state=checked]:text-white',
    },
    orange: {
        tarjeta:
            'border-orange-200 bg-orange-100 text-orange-900 dark:border-orange-900 dark:bg-orange-950/40 dark:text-orange-200',
        boton: 'bg-orange-500 text-white hover:bg-orange-600',
        anillo: 'ring-orange-500',
        casilla:
            'data-[state=checked]:border-orange-500 data-[state=checked]:bg-orange-500 data-[state=checked]:text-white',
    },
    blue: {
        tarjeta:
            'border-blue-200 bg-blue-100 text-blue-900 dark:border-blue-900 dark:bg-blue-950/40 dark:text-blue-200',
        boton: 'bg-blue-600 text-white hover:bg-blue-700',
        anillo: 'ring-blue-500',
        casilla:
            'data-[state=checked]:border-blue-600 data-[state=checked]:bg-blue-600 data-[state=checked]:text-white',
    },
    emerald: {
        tarjeta:
            'border-emerald-200 bg-emerald-100 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200',
        boton: 'bg-emerald-600 text-white hover:bg-emerald-700',
        anillo: 'ring-emerald-500',
        casilla:
            'data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600 data-[state=checked]:text-white',
    },
    red: {
        tarjeta:
            'border-red-200 bg-red-100 text-red-900 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200',
        boton: 'bg-red-600 text-white hover:bg-red-700',
        anillo: 'ring-red-500',
        casilla:
            'data-[state=checked]:border-red-600 data-[state=checked]:bg-red-600 data-[state=checked]:text-white',
    },
    zinc: {
        tarjeta:
            'border-zinc-200 bg-zinc-100 text-zinc-800 dark:border-zinc-800 dark:bg-zinc-900/60 dark:text-zinc-200',
        boton: 'bg-zinc-600 text-white hover:bg-zinc-700',
        anillo: 'ring-zinc-500',
        casilla:
            'data-[state=checked]:border-zinc-600 data-[state=checked]:bg-zinc-600 data-[state=checked]:text-white',
    },
    violet: {
        tarjeta:
            'border-violet-200 bg-violet-100 text-violet-900 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-200',
        boton: 'bg-violet-600 text-white hover:bg-violet-700',
        anillo: 'ring-violet-500',
        casilla:
            'data-[state=checked]:border-violet-600 data-[state=checked]:bg-violet-600 data-[state=checked]:text-white',
    },
} as const;

export type TarjetaEstado = {
    /** Identificador de la tarjeta (también su data-test). */
    id: string;
    titulo: string;
    valor: number;
    icono: LucideIcon;
    tono: keyof typeof TONOS;
    /** Texto pequeño debajo del número (por ejemplo, un desglose). */
    detalle?: string;
    /** Filtros que aplica "Ver"; vacío muestra todos los registros. */
    filtros: FiltroTarjeta[];
    /**
     * Agrupa varias tarjetas en una sola: en vez del número grande muestra una lista con la
     * cantidad de cada opción (ej. Tipo A y Tipo B) y una casilla para cada una. No lleva
     * "Ver": marcar o desmarcar una casilla ya filtra la tabla por las opciones marcadas
     * (quien arma la tarjeta ajusta sus filtros a ellas).
     */
    lista?: {
        opciones: {
            valor: string;
            etiqueta: string;
            /** Qué significa la opción: se muestra al pasar el cursor por su etiqueta. */
            descripcion?: string;
            cantidad: number;
            /** Color que toma la tarjeta cuando esta es la única opción marcada. */
            tono?: keyof typeof TONOS;
        }[];
        marcadas: string[];
        onCambiar: (marcadas: string[]) => void;
    };
};

/**
 * Tabla filtrada desde las tarjetas: cada "Ver" vuelve a montar la tabla (con `key`) ya
 * filtrada, sin pedir nada al servidor, como las tarjetas del Dashboard.
 */
export function useFiltroPorTarjeta() {
    const [vista, setVista] = useState<{
        n: number;
        tarjeta: string | null;
        filtros: FiltroTarjeta[];
    }>({ n: 0, tarjeta: null, filtros: [] });

    return {
        claveTabla: vista.n,
        filtrosIniciales: vista.filtros,
        tarjetaActiva: vista.tarjeta,
        ver: (tarjeta: TarjetaEstado) =>
            setVista((actual) => ({
                n: actual.n + 1,
                tarjeta: tarjeta.id,
                filtros: tarjeta.filtros,
            })),
    };
}

/**
 * Lista de una tarjeta agrupada: cada opción con su casilla y su cantidad. Cambiar una
 * casilla filtra la tabla al momento. Siempre queda al menos una marcada, para que la
 * tabla tenga algo que mostrar.
 */
function ListaTarjeta({
    id,
    lista,
    claseCasilla,
    onFiltrar,
}: {
    id: string;
    lista: NonNullable<TarjetaEstado['lista']>;
    claseCasilla: string;
    onFiltrar: () => void;
}) {
    const alternar = (valor: string, marcar: boolean) => {
        const marcadas = marcar
            ? [...lista.marcadas, valor]
            : lista.marcadas.filter((marcada) => marcada !== valor);

        if (marcadas.length > 0) {
            lista.onCambiar(marcadas);
            onFiltrar();
        }
    };

    return (
        <ul className="grid min-w-0 flex-1 gap-1.5">
            {lista.opciones.map((opcion) => {
                const idCasilla = `${id}-${opcion.valor}`;
                const marcada = lista.marcadas.includes(opcion.valor);

                return (
                    <li
                        key={opcion.valor}
                        className={cn(
                            'flex items-center gap-2 text-sm transition-opacity duration-200',
                            !marcada && 'opacity-60',
                        )}
                    >
                        <Checkbox
                            id={idCasilla}
                            checked={marcada}
                            onCheckedChange={(valor) =>
                                alternar(opcion.valor, valor === true)
                            }
                            className={cn(
                                'bg-white/70 transition-colors',
                                claseCasilla,
                            )}
                            data-test={`tarjeta-${idCasilla}`}
                        />
                        <label
                            htmlFor={idCasilla}
                            className="flex-1 cursor-pointer truncate"
                            title={opcion.descripcion}
                        >
                            {opcion.etiqueta}
                        </label>
                        <span className="text-lg font-bold tabular-nums">
                            {opcion.cantidad}
                        </span>
                    </li>
                );
            })}
        </ul>
    );
}

/**
 * Fila de tarjetas con el conteo de cada estado de un listado. "Ver" filtra la tabla por
 * ese estado y la tarjeta elegida queda resaltada.
 */
export default function TarjetasEstado({
    tarjetas,
    activa,
    onVer,
}: {
    tarjetas: TarjetaEstado[];
    activa: string | null;
    onVer: (tarjeta: TarjetaEstado) => void;
}) {
    return (
        <div
            data-tour="tarjetas"
            className={cn(
                'grid auto-rows-min gap-4 md:grid-cols-2',
                // Seis no caben en una fila mediana: dos filas de tres y, en pantallas muy
                // anchas, una sola.
                tarjetas.length >= 6
                    ? 'lg:grid-cols-3 2xl:grid-cols-6'
                    : tarjetas.length === 5
                      ? 'xl:grid-cols-5'
                      : 'xl:grid-cols-4',
            )}
        >
            {tarjetas.map((tarjeta) => {
                // Una tarjeta con lista toma el color de la opción si es la única marcada.
                const unicaMarcada =
                    tarjeta.lista?.marcadas.length === 1
                        ? tarjeta.lista.opciones.find(
                              (opcion) =>
                                  opcion.valor === tarjeta.lista?.marcadas[0],
                          )
                        : undefined;
                const tono = TONOS[unicaMarcada?.tono ?? tarjeta.tono];

                return (
                    <Card
                        key={tarjeta.id}
                        data-test={`tarjeta-${tarjeta.id}`}
                        data-tour={`tarjeta-${tarjeta.id}`}
                        className={cn(
                            'transition-colors duration-300',
                            tono.tarjeta,
                            activa === tarjeta.id &&
                                cn('ring-2 ring-offset-2', tono.anillo),
                        )}
                    >
                        <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                            <CardTitle className="text-sm font-medium">
                                {tarjeta.titulo}
                            </CardTitle>
                            <tarjeta.icono className="h-5 w-5 shrink-0" />
                        </CardHeader>
                        <CardContent className="flex items-end justify-between gap-2">
                            {tarjeta.lista ? (
                                <ListaTarjeta
                                    id={tarjeta.id}
                                    lista={tarjeta.lista}
                                    claseCasilla={tono.casilla}
                                    onFiltrar={() => onVer(tarjeta)}
                                />
                            ) : (
                                <>
                                    <div>
                                        <p className="text-3xl font-bold tabular-nums">
                                            {tarjeta.valor}
                                        </p>
                                        {tarjeta.detalle ? (
                                            <p className="text-xs opacity-80">
                                                {tarjeta.detalle}
                                            </p>
                                        ) : null}
                                    </div>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className={tono.boton}
                                        onClick={() => onVer(tarjeta)}
                                        data-test={`tarjeta-${tarjeta.id}-ver`}
                                    >
                                        Ver
                                    </Button>
                                </>
                            )}
                        </CardContent>
                    </Card>
                );
            })}
        </div>
    );
}

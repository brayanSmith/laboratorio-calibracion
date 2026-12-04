import { useHttp } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
    adjuntos,
    existentes as consultarExistentes,
    faltantes as consultarFaltantes,
    store,
} from '@/actions/App/Modules/Importaciones/Http/Controllers/ImportacionController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { MOTIVO_SIN_CONEXION, motivoErrorHttp } from '@/lib/motivo-error-http';
import type {
    ArchivoImportacion,
    ResumenImportacion,
    TipoImportacion,
} from '@/types';

/** Valor del select para un campo que no se toma de ninguna columna. */
const SIN_COLUMNA = 'ninguna';

type Props = {
    archivo: ArchivoImportacion;
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onAtras: () => void;
    onIniciada: (importacion: ResumenImportacion) => void;
};

type DatosImportacion = {
    tipo: TipoImportacion;
    archivo: string;
    nombre_original: string;
    mapeo: Record<string, number | null>;
};

type DatosAdjuntos = {
    tipo: TipoImportacion;
    lote: string;
    adjuntos: File[];
};

/** Registros del archivo que ya existen (ver ImportacionController::existentes()). */
type Existentes = {
    existentes: string[];
    total: number;
};

/** Registros del archivo que no existen (ver ImportacionController::faltantes()). */
type Faltantes = {
    faltantes: string[];
    total: number;
};

/** Archivos de la carpeta elegida que se van a subir, y cuántos se dejaron fuera. */
type CarpetaAdjuntos = {
    nombre: string;
    archivos: File[];
    omitidos: number;
};

/** Identificador del lote de adjuntos: agrupa las tandas en que se sube la carpeta. */
function nuevoLote(): string {
    const caracteres =
        'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

    return Array.from(crypto.getRandomValues(new Uint8Array(40)))
        .map((valor) => caracteres[valor % caracteres.length])
        .join('');
}

/**
 * Segundo paso: relacionar cada campo del tipo elegido con una columna del CSV, porque los
 * encabezados pueden cambiar de nombre u orden entre archivos. Arranca con las columnas
 * cuyos encabezados se parecen al campo.
 */
export default function RelacionarColumnasModal({
    archivo,
    open,
    onOpenChange,
    onAtras,
    onIniciada,
}: Props) {
    const { data, setData, post, processing, errors, transform } = useHttp<
        DatosImportacion,
        ResumenImportacion
    >({
        tipo: archivo.tipo,
        archivo: archivo.archivo,
        nombre_original: archivo.nombre_original,
        mapeo: archivo.sugerencias,
    });
    const subida = useHttp<DatosAdjuntos, { subidos: number }>({
        tipo: archivo.tipo,
        lote: '',
        adjuntos: [],
    });
    const consulta = useHttp<DatosImportacion, Existentes>({
        tipo: archivo.tipo,
        archivo: archivo.archivo,
        nombre_original: archivo.nombre_original,
        mapeo: archivo.sugerencias,
    });
    const consultaFaltantes = useHttp<DatosImportacion, Faltantes>({
        tipo: archivo.tipo,
        archivo: archivo.archivo,
        nombre_original: archivo.nombre_original,
        mapeo: archivo.sugerencias,
    });
    const [existentes, setExistentes] = useState<Existentes | null>(null);
    const [faltantes, setFaltantes] = useState<Faltantes | null>(null);
    const [carpeta, setCarpeta] = useState<CarpetaAdjuntos | null>(null);
    const [subidos, setSubidos] = useState<number | null>(null);
    const selectorCarpeta = useRef<HTMLInputElement>(null);

    // "webkitdirectory" (elegir una carpeta entera) no está en los tipos de React.
    useEffect(() => {
        selectorCarpeta.current?.setAttribute('webkitdirectory', '');
    }, [archivo.adjuntos]);

    const errores = errors as Partial<Record<string, string>>;
    const primeraFila = archivo.vista_previa[0] ?? [];

    const elegirCarpeta = (lista: FileList | null) => {
        const configuracion = archivo.adjuntos;

        if (!configuracion || !lista || lista.length === 0) {
            setCarpeta(null);

            return;
        }

        const todos = Array.from(lista);
        const archivos = todos.filter(
            (archivoCarpeta) =>
                configuracion.extensiones.includes(
                    archivoCarpeta.name.split('.').pop()?.toLowerCase() ?? '',
                ) &&
                archivoCarpeta.size <= configuracion.tamanio_maximo_kb * 1024,
        );

        setCarpeta({
            nombre: todos[0].webkitRelativePath.split('/')[0] || 'Carpeta',
            archivos,
            omitidos: todos.length - archivos.length,
        });
    };

    /**
     * Sube los adjuntos en tandas (PHP acepta pocos archivos por petición) y devuelve el lote.
     * Se detiene en la primera tanda que falle y devuelve el motivo.
     */
    const subirAdjuntos = async (): Promise<
        { lote: string | null } | { motivo: string }
    > => {
        if (!archivo.adjuntos || !carpeta || carpeta.archivos.length === 0) {
            return { lote: null };
        }

        const lote = nuevoLote();
        const porTanda = archivo.adjuntos.archivos_por_tanda;
        // Un error de validación no rechaza la promesa: llega por onError.
        let motivo: string | null = null;

        setSubidos(0);

        for (
            let inicio = 0;
            inicio < carpeta.archivos.length;
            inicio += porTanda
        ) {
            const tanda = carpeta.archivos.slice(inicio, inicio + porTanda);

            subida.transform(() => ({
                tipo: archivo.tipo,
                lote,
                adjuntos: tanda,
            }));
            await subida
                .post(adjuntos().url, {
                    onError: (erroresTanda) => {
                        motivo = Object.values(erroresTanda)[0] ?? null;
                    },
                    onHttpException: (respuesta) => {
                        motivo = motivoErrorHttp(respuesta);
                    },
                    onNetworkError: () => {
                        motivo = MOTIVO_SIN_CONEXION;
                    },
                })
                .catch(() => undefined);

            if (motivo !== null) {
                return { motivo };
            }

            setSubidos(inicio + tanda.length);
        }

        return { lote };
    };

    /**
     * Si el tipo distingue registros existentes (ej. ítems por código), primero pregunta
     * cuáles del archivo ya están registrados; si hay, el usuario elige si reemplazarlos u
     * omitirlos. Si la consulta falla, se importa igual: store() valida lo mismo y muestra
     * los errores.
     */
    const importar = () => {
        if (archivo.avisa_faltantes) {
            avisarFaltantes();

            return;
        }

        if (archivo.campo_existente === null) {
            void iniciarImportacion(false);

            return;
        }

        consulta.transform(() => ({ ...data }));
        consulta
            .post(consultarExistentes().url, {
                onSuccess: (respuesta) => {
                    if (respuesta.total > 0) {
                        setExistentes(respuesta);
                    } else {
                        void iniciarImportacion(false);
                    }
                },
                onError: () => void iniciarImportacion(false),
                onHttpException: () => void iniciarImportacion(false),
                onNetworkError: () => {
                    toast.error(
                        `No se pudo iniciar la importación: ${MOTIVO_SIN_CONEXION}`,
                    );
                },
            })
            .catch(() => undefined);
    };

    /**
     * Si el tipo actualiza lo que ya existe (ej. compras por Solped y Material), primero
     * pregunta cuáles del archivo no existen; si hay, el usuario elige si crearlos u
     * omitirlos. Si la consulta falla, se importa sin crear: esas filas se reportan.
     */
    const avisarFaltantes = () => {
        consultaFaltantes.transform(() => ({ ...data }));
        consultaFaltantes
            .post(consultarFaltantes().url, {
                onSuccess: (respuesta) => {
                    if (respuesta.total > 0) {
                        setFaltantes(respuesta);
                    } else {
                        void iniciarImportacion(false);
                    }
                },
                onError: () => void iniciarImportacion(false),
                onHttpException: () => void iniciarImportacion(false),
                onNetworkError: () => {
                    toast.error(
                        `No se pudo iniciar la importación: ${MOTIVO_SIN_CONEXION}`,
                    );
                },
            })
            .catch(() => undefined);
    };

    const elegirExistentes = (reemplazar: boolean) => {
        setExistentes(null);
        void iniciarImportacion(reemplazar);
    };

    const elegirFaltantes = (crear: boolean) => {
        setFaltantes(null);
        void iniciarImportacion(false, crear);
    };

    const iniciarImportacion = async (
        reemplazar: boolean,
        crearFaltantes = false,
    ) => {
        const resultado = await subirAdjuntos();

        if ('motivo' in resultado) {
            setSubidos(null);
            toast.error(
                `No se pudieron subir los adjuntos: ${resultado.motivo}`,
            );

            return;
        }

        transform((datos) => ({
            ...datos,
            lote_adjuntos: resultado.lote,
            ...(archivo.campo_existente !== null
                ? { reemplazar_existentes: reemplazar }
                : {}),
            ...(archivo.avisa_faltantes
                ? { crear_faltantes: crearFaltantes }
                : {}),
        }));
        post(store().url, {
            onSuccess: onIniciada,
            // Los errores del mapeo y del archivo se ven en la modal; el resto, en el aviso.
            onError: (erroresImportacion) => {
                const otro = Object.entries(erroresImportacion).find(
                    ([campo]) =>
                        campo !== 'archivo' && !campo.startsWith('mapeo.'),
                );

                if (otro) {
                    toast.error(
                        `No se pudo iniciar la importación: ${otro[1]}`,
                    );
                }
            },
            onHttpException: (respuesta) => {
                toast.error(
                    `No se pudo iniciar la importación: ${motivoErrorHttp(respuesta)}`,
                );
            },
            onNetworkError: () => {
                toast.error(
                    `No se pudo iniciar la importación: ${MOTIVO_SIN_CONEXION}`,
                );
            },
        })
            .catch(() => undefined)
            .finally(() => setSubidos(null));
    };

    const subiendo = subidos !== null && carpeta !== null;
    const etiquetaExistente =
        archivo.campos.find((campo) => campo.clave === archivo.campo_existente)
            ?.etiqueta ?? 'Identificador';

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-3xl">
                <DialogHeader>
                    <DialogTitle>
                        Relacionar columnas · {archivo.tipo_etiqueta}
                    </DialogTitle>
                    <DialogDescription>
                        Elige qué columna de{' '}
                        <strong>{archivo.nombre_original}</strong> corresponde a
                        cada campo. Los marcados con * son obligatorios.
                        {archivo.nota ? ` ${archivo.nota}` : null}
                    </DialogDescription>
                </DialogHeader>

                <InputError message={errores.archivo} />

                <div
                    className="divide-y rounded-lg border"
                    data-test="importar-mapeo"
                >
                    <div className="hidden grid-cols-[1fr_1fr_1fr] gap-3 bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground sm:grid">
                        <span>Campo</span>
                        <span>Columna del CSV</span>
                        <span>Ejemplo (primera fila)</span>
                    </div>
                    {archivo.campos.map((campo) => {
                        const indice = data.mapeo[campo.clave] ?? null;
                        const error = errores[`mapeo.${campo.clave}`];

                        return (
                            <div
                                key={campo.clave}
                                className="grid items-center gap-2 px-3 py-2 sm:grid-cols-[1fr_1fr_1fr] sm:gap-3"
                            >
                                <div className="text-sm">
                                    <label
                                        htmlFor={`mapeo-${campo.clave}`}
                                        className="font-medium"
                                    >
                                        {campo.etiqueta}
                                        {campo.requerido ? (
                                            <span className="text-destructive">
                                                {' '}
                                                *
                                            </span>
                                        ) : null}
                                    </label>
                                    {campo.ayuda ? (
                                        <p className="text-xs text-muted-foreground">
                                            {campo.ayuda}
                                        </p>
                                    ) : null}
                                </div>
                                <div>
                                    <Select
                                        value={
                                            indice === null
                                                ? SIN_COLUMNA
                                                : String(indice)
                                        }
                                        onValueChange={(valor) =>
                                            setData('mapeo', {
                                                ...data.mapeo,
                                                [campo.clave]:
                                                    valor === SIN_COLUMNA
                                                        ? null
                                                        : Number(valor),
                                            })
                                        }
                                    >
                                        <SelectTrigger
                                            id={`mapeo-${campo.clave}`}
                                            className="w-full"
                                            aria-invalid={!!error}
                                            data-test={`mapeo-${campo.clave}`}
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={SIN_COLUMNA}>
                                                — No importar —
                                            </SelectItem>
                                            {archivo.encabezados.map(
                                                (encabezado, posicion) => (
                                                    <SelectItem
                                                        key={posicion}
                                                        value={String(posicion)}
                                                    >
                                                        {encabezado}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={error} />
                                </div>
                                <span className="truncate text-sm text-muted-foreground">
                                    {indice === null
                                        ? '—'
                                        : primeraFila[indice] || '(vacío)'}
                                </span>
                            </div>
                        );
                    })}
                </div>

                {archivo.adjuntos ? (
                    <div
                        className="space-y-2 rounded-lg border p-3"
                        data-test="importar-adjuntos"
                    >
                        <div className="text-sm">
                            <label
                                htmlFor="importar-carpeta-adjuntos"
                                className="font-medium"
                            >
                                Carpeta de adjuntos
                            </label>
                            <p className="text-xs text-muted-foreground">
                                Elige la carpeta con los archivos que nombra la
                                columna Adjunto. Se emparejan por nombre (ej.
                                certificado-001.pdf). Se aceptan{' '}
                                {archivo.adjuntos.extensiones.join(', ')} de
                                hasta{' '}
                                {archivo.adjuntos.tamanio_maximo_kb / 1024} MB.
                            </p>
                        </div>
                        <input
                            ref={selectorCarpeta}
                            id="importar-carpeta-adjuntos"
                            type="file"
                            multiple
                            disabled={processing || subiendo}
                            onChange={(event) =>
                                elegirCarpeta(event.target.files)
                            }
                            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-muted file:px-3 file:py-1.5 file:text-sm"
                            data-test="importar-carpeta-adjuntos"
                        />
                        {carpeta ? (
                            <p
                                className="text-xs text-muted-foreground"
                                data-test="importar-carpeta-resumen"
                            >
                                <strong>{carpeta.nombre}</strong>:{' '}
                                {carpeta.archivos.length} archivo(s) para subir
                                {carpeta.omitidos > 0
                                    ? ` · ${carpeta.omitidos} omitido(s) por su tipo o tamaño`
                                    : ''}
                            </p>
                        ) : null}
                        {subiendo ? (
                            <p className="text-xs font-medium">
                                Subiendo adjuntos: {subidos} de{' '}
                                {carpeta.archivos.length}
                            </p>
                        ) : null}
                    </div>
                ) : null}

                <DialogFooter className="gap-2">
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={onAtras}
                        disabled={processing || subiendo}
                    >
                        Atrás
                    </Button>
                    <Button
                        type="button"
                        onClick={importar}
                        loading={
                            processing ||
                            subiendo ||
                            consulta.processing ||
                            consultaFaltantes.processing
                        }
                        data-test="importar-iniciar"
                    >
                        Importar
                    </Button>
                </DialogFooter>

                {/* Dentro del contenido: como hermana, Radix cerraría esta modal al abrir la otra. */}
                <Dialog
                    open={existentes !== null}
                    onOpenChange={(abierta) => {
                        if (!abierta) {
                            setExistentes(null);
                        }
                    }}
                >
                    <DialogContent
                        className="sm:max-w-lg"
                        data-test="importar-existentes"
                    >
                        <DialogHeader>
                            <DialogTitle>
                                {existentes?.total === 1
                                    ? 'Hay 1 registro que ya existe'
                                    : `Hay ${existentes?.total} registros que ya existen`}
                            </DialogTitle>
                            <DialogDescription>
                                Estos valores de {etiquetaExistente} del archivo
                                ya están registrados. ¿Qué deseas hacer con
                                ellos?
                            </DialogDescription>
                        </DialogHeader>

                        <div className="max-h-48 overflow-y-auto rounded-lg border bg-muted/40 p-3">
                            <div
                                className="flex flex-wrap gap-1.5"
                                data-test="importar-existentes-lista"
                            >
                                {existentes?.existentes.map((valor) => (
                                    <span
                                        key={valor}
                                        className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs"
                                    >
                                        {valor}
                                    </span>
                                ))}
                            </div>
                            {existentes &&
                            existentes.total > existentes.existentes.length ? (
                                <p className="mt-2 text-xs text-muted-foreground">
                                    y{' '}
                                    {existentes.total -
                                        existentes.existentes.length}{' '}
                                    más.
                                </p>
                            ) : null}
                        </div>

                        <ul className="space-y-1 text-sm text-muted-foreground">
                            <li>
                                <strong className="text-foreground">
                                    Reemplazar existentes:
                                </strong>{' '}
                                se actualizan con los datos del archivo. Las
                                celdas vacías no borran lo que ya está guardado.
                            </li>
                            <li>
                                <strong className="text-foreground">
                                    Omitir existentes:
                                </strong>{' '}
                                se dejan como están y esas filas se reportan
                                como repetidas. Los nuevos se importan igual.
                            </li>
                        </ul>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setExistentes(null)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => elegirExistentes(false)}
                                data-test="importar-omitir-existentes"
                            >
                                Omitir existentes
                            </Button>
                            <Button
                                type="button"
                                onClick={() => elegirExistentes(true)}
                                data-test="importar-reemplazar-existentes"
                            >
                                Reemplazar existentes
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>

                <Dialog
                    open={faltantes !== null}
                    onOpenChange={(abierta) => {
                        if (!abierta) {
                            setFaltantes(null);
                        }
                    }}
                >
                    <DialogContent
                        className="sm:max-w-lg"
                        data-test="importar-faltantes"
                    >
                        <DialogHeader>
                            <DialogTitle>
                                {faltantes?.total === 1
                                    ? `Hay 1 registro de ${archivo.tipo_etiqueta.toLowerCase()} que no existe`
                                    : `Hay ${faltantes?.total} registros de ${archivo.tipo_etiqueta.toLowerCase()} que no existen`}
                            </DialogTitle>
                            <DialogDescription>
                                Estos registros del archivo no están en el
                                sistema. ¿Deseas crearlos?
                            </DialogDescription>
                        </DialogHeader>

                        <div className="max-h-48 overflow-y-auto rounded-lg border bg-muted/40 p-3">
                            <div
                                className="flex flex-wrap gap-1.5"
                                data-test="importar-faltantes-lista"
                            >
                                {faltantes?.faltantes.map((valor) => (
                                    <span
                                        key={valor}
                                        className="rounded-md border bg-background px-2 py-0.5 font-mono text-xs"
                                    >
                                        {valor}
                                    </span>
                                ))}
                            </div>
                            {faltantes &&
                            faltantes.total > faltantes.faltantes.length ? (
                                <p className="mt-2 text-xs text-muted-foreground">
                                    y{' '}
                                    {faltantes.total -
                                        faltantes.faltantes.length}{' '}
                                    más.
                                </p>
                            ) : null}
                        </div>

                        <ul className="space-y-1 text-sm text-muted-foreground">
                            <li>
                                <strong className="text-foreground">
                                    Crearlos:
                                </strong>{' '}
                                se registran con los datos del archivo.
                            </li>
                            <li>
                                <strong className="text-foreground">
                                    Solo actualizar existentes:
                                </strong>{' '}
                                esas filas se omiten y se reportan. Los que ya
                                existen se actualizan igual.
                            </li>
                        </ul>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => setFaltantes(null)}
                            >
                                Cancelar
                            </Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => elegirFaltantes(false)}
                                data-test="importar-omitir-faltantes"
                            >
                                Solo actualizar existentes
                            </Button>
                            <Button
                                type="button"
                                onClick={() => elegirFaltantes(true)}
                                data-test="importar-crear-faltantes"
                            >
                                Crearlos
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </DialogContent>
        </Dialog>
    );
}

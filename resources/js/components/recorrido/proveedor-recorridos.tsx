import { router } from '@inertiajs/react';
import type { Driver } from 'driver.js';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { RecorridosContext } from '@/hooks/use-recorrido';
import type { ContextoRecorridos } from '@/hooks/use-recorrido';
import { crearRecorrido } from '@/lib/recorrido';
import type { Recorrido } from '@/lib/recorrido';

/**
 * Lleva los recorridos guiados de un layout: cuál está en curso (solo uno a la vez), cuáles
 * ya vio el usuario y cuál es el de la página actual. No sabe dónde se guardan los vistos:
 * los recibe del servidor (`vistos`) y avisa con `alMarcarVisto`, así sirve para el portal
 * y, más adelante, para el laboratorio.
 */
export default function ProveedorRecorridos({
    vistos,
    alMarcarVisto,
    children,
}: {
    vistos: string[];
    alMarcarVisto: (clave: string) => void;
    children: ReactNode;
}) {
    // Los que se marcan en esta visita, mientras la siguiente respuesta del servidor los trae.
    const [vistosAhora, setVistosAhora] = useState<string[]>([]);
    const [recorridoPagina, setRecorridoPagina] = useState<Recorrido | null>(
        null,
    );
    const activo = useRef<{ clave: string; driver: Driver } | null>(null);
    const alMarcar = useRef(alMarcarVisto);

    useEffect(() => {
        alMarcar.current = alMarcarVisto;
    }, [alMarcarVisto]);

    const detenerActivo = useCallback(() => {
        const actual = activo.current;
        activo.current = null;
        actual?.driver.destroy();
    }, []);

    const iniciar = useCallback(
        (recorrido: Recorrido) => {
            detenerActivo();

            const nuevo = crearRecorrido(recorrido, () => {
                if (activo.current?.driver === nuevo) {
                    activo.current = null;
                }
            });

            if (!nuevo) {
                return;
            }

            activo.current = { clave: recorrido.clave, driver: nuevo };
            nuevo.drive();
        },
        [detenerActivo],
    );

    const detener = useCallback(
        (clave: string) => {
            if (activo.current?.clave === clave) {
                detenerActivo();
            }
        },
        [detenerActivo],
    );

    const marcarVisto = useCallback((clave: string) => {
        setVistosAhora((actuales) =>
            actuales.includes(clave) ? actuales : [...actuales, clave],
        );
        alMarcar.current(clave);
    }, []);

    // Al ir a otra página se cierra el recorrido en curso (sus elementos van a desaparecer).
    useEffect(() => {
        const quitar = router.on('start', detenerActivo);

        return () => {
            quitar();
            detenerActivo();
        };
    }, [detenerActivo]);

    const contexto = useMemo<ContextoRecorridos>(
        () => ({
            vistos: new Set([...vistos, ...vistosAhora]),
            marcarVisto,
            iniciar,
            detener,
            recorridoPagina,
            setRecorridoPagina,
        }),
        [vistos, vistosAhora, marcarVisto, iniciar, detener, recorridoPagina],
    );

    return (
        <RecorridosContext.Provider value={contexto}>
            {children}
        </RecorridosContext.Provider>
    );
}

import { createContext, useContext, useEffect } from 'react';
import type { Recorrido } from '@/lib/recorrido';

/**
 * Lo que comparte ProveedorRecorridos con las páginas, las modales y el botón de ayuda.
 * Las funciones no cambian entre renders, así que pueden ir en las dependencias de un efecto.
 */
export type ContextoRecorridos = {
    /** Claves de los recorridos que el usuario ya vio (no se le vuelven a mostrar solos). */
    vistos: ReadonlySet<string>;
    marcarVisto: (clave: string) => void;
    /** Inicia el recorrido; si había otro en curso, lo cierra. */
    iniciar: (recorrido: Recorrido) => void;
    /** Cierra el recorrido si es el que está en curso. */
    detener: (clave: string) => void;
    /** El recorrido de la página actual, el que inicia el botón de ayuda del encabezado. */
    recorridoPagina: Recorrido | null;
    setRecorridoPagina: (recorrido: Recorrido | null) => void;
};

export const RecorridosContext = createContext<ContextoRecorridos | null>(null);

/** El contexto de los recorridos, o null fuera de un ProveedorRecorridos. */
export function useRecorridos(): ContextoRecorridos | null {
    return useContext(RecorridosContext);
}

/** Tiempo para que la pantalla (o la animación de la modal) termine de dibujarse. */
const ESPERA_INICIO_MS = 450;

/**
 * Engancha un recorrido a la página o modal que lo usa: se muestra solo la primera vez
 * (y queda marcado como visto), se cierra si la pantalla se desmonta y, con `pagina`, queda
 * como el recorrido que inicia el botón de ayuda del encabezado. Fuera de un
 * ProveedorRecorridos no hace nada.
 */
export function useRecorrido(
    recorrido: Recorrido,
    {
        pagina = false,
        automatico = true,
    }: { pagina?: boolean; automatico?: boolean } = {},
): void {
    const contexto = useRecorridos();
    const yaVisto = contexto?.vistos.has(recorrido.clave) ?? true;
    const iniciar = contexto?.iniciar;
    const detener = contexto?.detener;
    const marcarVisto = contexto?.marcarVisto;
    const setRecorridoPagina = contexto?.setRecorridoPagina;

    useEffect(() => {
        if (!setRecorridoPagina || !pagina) {
            return;
        }

        setRecorridoPagina(recorrido);

        return () => setRecorridoPagina(null);
    }, [setRecorridoPagina, pagina, recorrido]);

    useEffect(() => {
        if (!iniciar || !marcarVisto || !automatico || yaVisto) {
            return;
        }

        const espera = window.setTimeout(() => {
            marcarVisto(recorrido.clave);
            iniciar(recorrido);
        }, ESPERA_INICIO_MS);

        return () => window.clearTimeout(espera);
    }, [iniciar, marcarVisto, automatico, yaVisto, recorrido]);

    useEffect(() => {
        if (!detener) {
            return;
        }

        return () => detener(recorrido.clave);
    }, [detener, recorrido.clave]);
}

import { CircleHelp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useRecorridos } from '@/hooks/use-recorrido';
import type { Recorrido } from '@/lib/recorrido';
import { cn } from '@/lib/utils';

/**
 * Botón de ayuda que (re)inicia un recorrido guiado. Sin `recorrido` inicia el de la página
 * actual (el del encabezado); dentro de una modal se le pasa el de la modal. No se muestra
 * si no hay recorrido o si está fuera de un ProveedorRecorridos.
 */
export default function BotonRecorrido({
    recorrido,
    conTexto = false,
    className,
}: {
    recorrido?: Recorrido;
    /** Muestra "Ayuda" junto al ícono desde pantallas medianas (en el encabezado). */
    conTexto?: boolean;
    className?: string;
}) {
    const contexto = useRecorridos();
    const aIniciar = recorrido ?? contexto?.recorridoPagina;

    if (!contexto || !aIniciar) {
        return null;
    }

    return (
        <Button
            type="button"
            variant="ghost"
            size={conTexto ? 'sm' : 'icon'}
            className={cn(!conTexto && 'size-8', className)}
            onClick={() => contexto.iniciar(aIniciar)}
            aria-label="Ver recorrido de ayuda"
            title="Ver recorrido de ayuda"
            data-tour={recorrido ? undefined : 'ayuda'}
            data-test="boton-recorrido"
        >
            <CircleHelp className="size-4" />
            {conTexto ? (
                <span className="sr-only sm:not-sr-only">Ayuda</span>
            ) : null}
        </Button>
    );
}

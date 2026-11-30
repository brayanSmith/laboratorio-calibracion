import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * El "Exportar" de las listas del celular (en pantallas grandes lo trae la tabla): cuántos
 * equipos se ven y el botón que los descarga con la búsqueda y el filtro aplicados.
 */
export default function BotonExportarMovil({
    cantidad,
    onExportar,
}: {
    cantidad: number;
    onExportar: () => void;
}) {
    return (
        <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">{cantidad} equipos</p>
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={cantidad === 0}
                onClick={onExportar}
                data-test="portal-exportar-movil"
                data-tour="exportar"
            >
                <Download className="size-4" />
                Exportar
            </Button>
        </div>
    );
}

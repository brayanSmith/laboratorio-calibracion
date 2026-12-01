import { useHttp, usePage } from '@inertiajs/react';
import BrandingHead from '@/components/branding-head';
import ProveedorRecorridos from '@/components/recorrido/proveedor-recorridos';
import AppLayoutTemplate from '@/layouts/app/app-sidebar-layout';
import { visto } from '@/routes/recorridos';
import type { BreadcrumbItem } from '@/types';

/**
 * Marco del laboratorio. Lleva los recorridos guiados (ver lib/recorridos-laboratorio.ts):
 * cada página registra el suyo y el botón Ayuda del encabezado lo inicia.
 */
export default function AppLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}) {
    const { recorridosVistos } = usePage().props;
    const marcarVisto = useHttp({});

    // Si falla, solo se vuelve a mostrar el recorrido la próxima vez: no vale la pena avisar.
    const alMarcarVisto = (clave: string) =>
        void marcarVisto.post(visto(clave).url).catch(() => undefined);

    return (
        <ProveedorRecorridos
            vistos={recorridosVistos ?? []}
            alMarcarVisto={alMarcarVisto}
        >
            <AppLayoutTemplate breadcrumbs={breadcrumbs}>
                <BrandingHead />
                {children}
            </AppLayoutTemplate>
        </ProveedorRecorridos>
    );
}

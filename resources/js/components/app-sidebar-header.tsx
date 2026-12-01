import { AgendarAcciones } from '@/components/agendar-acciones';
import { Breadcrumbs } from '@/components/breadcrumbs';
import BotonRecorrido from '@/components/recorrido/boton-recorrido';
import { SidebarTrigger } from '@/components/ui/sidebar';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-2 rounded-t-xl border-b border-sidebar-border/50 bg-background px-6 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12 md:bg-background/95 md:px-4 md:backdrop-blur md:supports-[backdrop-filter]:bg-background/60">
            <div className="flex items-center gap-2">
                <SidebarTrigger className="-ml-1" />
                <Breadcrumbs breadcrumbs={breadcrumbs} />
            </div>
            <AgendarAcciones />
            {/* En el celular los atajos bajan a una barra fija: la ayuda queda a la derecha. */}
            <BotonRecorrido conTexto className="ml-auto md:ml-0" />
        </header>
    );
}

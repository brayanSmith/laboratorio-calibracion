import type { TipoImportacion } from '@/types';

/**
 * Lo que se puede importar desde un CSV (ver TipoImportacion en el servidor), en el orden
 * del selector. Cada tipo se muestra solo a quien tiene su permiso de importación (ver
 * permisoImportacion()); `ruta` es el listado que se recarga al terminar la importación si
 * el usuario lo está viendo.
 */
export const tiposImportacion: {
    value: TipoImportacion;
    label: string;
    ruta: string;
}[] = [
    { value: 'equipos', label: 'Equipos', ruta: '/equipos' },
    {
        value: 'equipo-historicos',
        label: 'Histórico de equipos',
        ruta: '/equipos',
    },
    { value: 'areas', label: 'Áreas', ruta: '/areas' },
    { value: 'bahias', label: 'Bahías', ruta: '/bahias' },
    {
        value: 'bahia-usuarios',
        label: 'Usuarios de bahías',
        ruta: '/bahias',
    },
    {
        value: 'checklist-mantenimiento',
        label: 'Checklist de mantenimiento',
        ruta: '/tipos-equipo',
    },
    { value: 'clientes', label: 'Clientes', ruta: '/clientes' },
    { value: 'compras', label: 'Compras', ruta: '/compras' },
    {
        value: 'empresas-terceras',
        label: 'Laboratorios terceros',
        ruta: '/empresas-terceras',
    },
    { value: 'fabricantes', label: 'Fabricantes', ruta: '/fabricantes' },
    { value: 'items', label: 'Ítems', ruta: '/items' },
    { value: 'novedades', label: 'Novedades', ruta: '/novedades' },
    {
        value: 'procedimientos-calibracion',
        label: 'Procedimientos de calibración',
        ruta: '/procedimientos-calibracion',
    },
    { value: 'tipos-equipo', label: 'Tipos de equipo', ruta: '/tipos-equipo' },
];

/** Permiso del grupo "Importaciones" que habilita importar el tipo (ver TenantPermission). */
export function permisoImportacion(tipo: TipoImportacion): string {
    return `importaciones.${tipo}`;
}

/** Evento con el que una página abre el botón Importar del menú superior (ver ImportarDatos). */
export const EVENTO_ABRIR_IMPORTACION = 'abrir-importacion';

/**
 * Abre "Importar datos" con el tipo ya elegido (ej. el botón Importar de Compras), sin pasar
 * estado por los componentes: el botón Importar del menú escucha este evento.
 */
export function abrirImportacion(tipo: TipoImportacion): void {
    window.dispatchEvent(
        new CustomEvent<TipoImportacion>(EVENTO_ABRIR_IMPORTACION, {
            detail: tipo,
        }),
    );
}

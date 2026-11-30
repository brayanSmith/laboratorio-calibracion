import {
    Archive,
    CircleHelp,
    Download,
    FileText,
    Filter,
    Gauge,
    History,
    Info,
    KeyRound,
    LayoutGrid,
    MapPin,
    ListChecks,
    Menu,
    Monitor,
    Route,
    Search,
    Siren,
    Sparkles,
    UserRound,
} from 'lucide-react';
import type { Recorrido, PasoRecorrido } from '@/lib/recorrido';

/** El botón "Exportar" de las listas: en la tabla o, en el celular, sobre la lista. */
const PASO_EXPORTAR: PasoRecorrido = {
    elemento: 'exportar',
    icono: Download,
    titulo: 'Exporta a Excel',
    descripcion:
        'Descarga la lista tal como la estás viendo, con la búsqueda y los filtros que tengas aplicados, en un archivo que se abre en Excel.',
};

/**
 * Los recorridos guiados del portal de clientes. Cada `clave` debe existir en el enum
 * RecorridoPortal del servidor (si no, no se puede marcar como visto). Los `elemento` son
 * los atributos `data-tour` de cada pantalla; un paso cuyo elemento no se ve se salta solo.
 */
export const RECORRIDO_EQUIPOS: Recorrido = {
    clave: 'equipos',
    pasos: [
        {
            icono: Sparkles,
            titulo: 'Bienvenido a tu portal',
            descripcion:
                'En un minuto te mostramos cómo consultar tus equipos. Puedes repetir este recorrido cuando quieras con el botón Ayuda.',
        },
        {
            elemento: 'portal-alertas',
            icono: Siren,
            titulo: 'Lo que requiere tu atención',
            descripcion:
                'Aquí aparecen los equipos vencidos o por vencer, del más urgente al menos urgente. Si todo está al día, verás un aviso en verde.',
        },
        {
            elemento: 'portal-tarjetas',
            icono: LayoutGrid,
            titulo: 'Resumen por estado',
            descripcion:
                'Cuántos equipos tienes en cada estado. Con el botón Ver filtras la lista por ese estado.',
        },
        {
            elemento: 'portal-buscar',
            icono: Search,
            titulo: 'Busca un equipo',
            descripcion: 'Escribe su código, modelo, serie o bahía.',
        },
        {
            elemento: 'portal-filtros',
            icono: Filter,
            titulo: 'Filtra por estado',
            descripcion:
                'Toca un filtro para ver solo los vencidos, los próximos a vencer, etc.',
        },
        {
            elemento: 'portal-lista-equipos',
            icono: Monitor,
            titulo: 'Tus equipos',
            descripcion:
                'Toca un equipo para ver su historial y descargar sus certificados e informes.',
        },
        PASO_EXPORTAR,
        {
            elemento: 'portal-menu',
            icono: Menu,
            titulo: 'Menú',
            descripcion:
                'Cambia entre tus equipos, el seguimiento de tus bahías (si tienes) y tu cuenta, o sal del portal.',
        },
        {
            elemento: 'ayuda',
            icono: CircleHelp,
            titulo: '¿Tienes dudas?',
            descripcion:
                'Con este botón repites el recorrido de la pantalla en la que estés.',
        },
    ],
};

export const RECORRIDO_EQUIPO: Recorrido = {
    clave: 'equipo',
    pasos: [
        {
            elemento: 'equipo-datos',
            icono: Info,
            titulo: 'Datos del equipo',
            descripcion: 'Su código, tipo, modelo, serie y dónde está ubicado.',
        },
        {
            elemento: 'equipo-historial',
            icono: History,
            titulo: 'Historial de servicios',
            descripcion:
                'Cada vez que el equipo pasó por el laboratorio, del más reciente al más antiguo, con la etapa en que va.',
        },
        {
            elemento: 'equipo-ver-traza',
            icono: Route,
            titulo: 'Ver traza',
            descripcion:
                'Abre el paso a paso del servicio: cuándo se recibió el equipo, cuándo se atendió y cuándo se despachó.',
        },
        {
            elemento: 'equipo-documentos',
            icono: FileText,
            titulo: 'Certificados e informes',
            descripcion:
                'Cuando un servicio termina, aquí descargas sus documentos.',
        },
        {
            elemento: 'equipo-servicios-anteriores',
            icono: Archive,
            titulo: 'Servicios anteriores',
            descripcion:
                'Los servicios registrados antes de llevar el control en este sistema.',
        },
    ],
};

export const RECORRIDO_TRAZA_EQUIPO: Recorrido = {
    clave: 'traza-equipo',
    pasos: [
        {
            elemento: 'traza-progreso',
            icono: Gauge,
            titulo: 'Avance del servicio',
            descripcion: 'La barra muestra en qué etapa va el equipo.',
        },
        {
            elemento: 'traza-pasos',
            icono: ListChecks,
            titulo: 'Paso a paso',
            descripcion:
                'Cada etapa con su fecha. La última es el estado actual; las que aparecen en gris son las que faltan.',
        },
    ],
};

export const RECORRIDO_CUENTA: Recorrido = {
    clave: 'cuenta',
    pasos: [
        {
            elemento: 'cuenta-datos',
            icono: UserRound,
            titulo: 'Tus datos de acceso',
            descripcion:
                'Tu usuario para entrar al portal y el correo al que llega la recuperación de la contraseña.',
        },
        {
            elemento: 'cuenta-contrasena',
            icono: KeyRound,
            titulo: 'Cambia tu contraseña',
            descripcion:
                'Escribe la actual y la nueva (al menos 8 caracteres) y guarda.',
        },
    ],
};

export const RECORRIDO_SEGUIMIENTO: Recorrido = {
    clave: 'seguimiento',
    pasos: [
        {
            icono: MapPin,
            titulo: 'Seguimiento por bahía',
            descripcion:
                'Aquí ves los equipos de los ingresos de tus bahías y en qué etapa va cada uno, del ingreso más reciente al más antiguo.',
        },
        {
            elemento: 'seguimiento-estados',
            icono: LayoutGrid,
            titulo: 'Filtra por etapa',
            descripcion:
                'Cuántos equipos hay en cada etapa. Toca una tarjeta para ver solo esos; Pendientes junta todos los que aún no se entregan.',
        },
        {
            elemento: 'seguimiento-bahias',
            icono: Filter,
            titulo: 'Elige una bahía',
            descripcion:
                'Si tienes varias bahías, ve los equipos de todas o de una sola.',
        },
        {
            elemento: 'seguimiento-buscar',
            icono: Search,
            titulo: 'Busca un equipo',
            descripcion:
                'Escribe su código, modelo, serie o el código del ingreso.',
        },
        {
            elemento: 'seguimiento-lista',
            icono: History,
            titulo: 'Los equipos',
            descripcion:
                'Toca un equipo para ver su historial paso a paso, sus fotos de recepción y sus certificados e informes.',
        },
        PASO_EXPORTAR,
    ],
};

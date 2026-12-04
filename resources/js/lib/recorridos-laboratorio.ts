import {
    BellRing,
    BookOpen,
    CircleHelp,
    ClipboardCheck,
    Contact,
    FileUp,
    Filter,
    Gauge,
    Handshake,
    LayoutGrid,
    ListChecks,
    MapPin,
    Menu,
    PackageCheck,
    Plus,
    Search,
    ShieldCheck,
    Sparkles,
    Table,
    Target,
    TriangleAlert,
    Truck,
    UserPlus,
    Users,
    Wrench,
    Zap,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { PasoRecorrido, Recorrido } from '@/lib/recorrido';

/**
 * Los recorridos guiados del panel del laboratorio. Cada `clave` debe existir en el enum
 * RecorridoLaboratorio del servidor (si no, no se puede marcar como visto). Los `elemento`
 * son los atributos `data-tour` de cada pantalla; un paso cuyo elemento no se ve (p. ej. un
 * botón para el que el usuario no tiene permiso) se salta solo.
 */

const PASO_AYUDA: PasoRecorrido = {
    elemento: 'ayuda',
    icono: CircleHelp,
    titulo: '¿Tienes dudas?',
    descripcion:
        'Con este botón repites el recorrido de la pantalla en la que estés.',
};

/** Los pasos de las listas (DataTable): buscar, filtrar por columna y la tabla. */
const PASOS_TABLA: PasoRecorrido[] = [
    {
        elemento: 'tabla-buscar',
        icono: Search,
        titulo: 'Busca',
        descripcion: 'Escribe cualquier dato del registro para encontrarlo.',
    },
    {
        elemento: 'tabla-filtros',
        icono: Filter,
        titulo: 'Filtra por columna',
        descripcion:
            'Debajo de cada título puedes filtrar esa columna. Con el título ordenas la lista y arrastrando su borde cambias el ancho.',
    },
    {
        elemento: 'tabla',
        icono: Table,
        titulo: 'La lista',
        descripcion:
            'Con los botones al final de cada fila ves, editas o eliminas el registro, según tus permisos.',
    },
];

/**
 * Un recorrido de una página de lista: qué es, el botón para crear, otros pasos propios de
 * la página y los de la tabla.
 */
function recorridoLista({
    clave,
    icono,
    titulo,
    descripcion,
    nuevo,
    pasos = [],
}: {
    clave: string;
    icono: LucideIcon;
    titulo: string;
    descripcion: string;
    /** Qué crea el botón principal, p. ej. "un equipo". */
    nuevo?: string;
    /** Pasos propios de la página, entre la presentación y la tabla. */
    pasos?: PasoRecorrido[];
}): Recorrido {
    return {
        clave,
        pasos: [
            { icono, titulo, descripcion },
            ...pasos,
            ...(nuevo
                ? [
                      {
                          elemento: 'nuevo',
                          icono: Plus,
                          titulo: 'Crea un registro',
                          descripcion: `Con este botón registras ${nuevo}.`,
                      },
                  ]
                : []),
            ...PASOS_TABLA,
        ],
    };
}

const PASO_TARJETAS_ESTADO: PasoRecorrido = {
    elemento: 'tarjetas',
    icono: LayoutGrid,
    titulo: 'Resumen por estado',
    descripcion:
        'Cuántos registros hay en cada estado. Toca una tarjeta para ver solo esos en la lista.',
};

const PASO_PESTANAS_TERCERO: PasoRecorrido = {
    elemento: 'pestanas',
    icono: Handshake,
    titulo: 'Local o tercero',
    descripcion:
        'En Local están los que hace tu laboratorio; en Tercero, los enviados a un laboratorio externo.',
};

export const RECORRIDO_DASHBOARD: Recorrido = {
    clave: 'dashboard',
    pasos: [
        {
            icono: Sparkles,
            titulo: 'Bienvenido',
            descripcion:
                'En un minuto te mostramos cómo moverte por el sistema. Puedes repetir este recorrido cuando quieras con el botón Ayuda, y cada pantalla tiene el suyo.',
        },
        {
            elemento: 'menu',
            icono: Menu,
            titulo: 'Menú',
            descripcion:
                'Aquí están todos los módulos a los que tienes acceso: la operación (equipos, ingresos, servicios y despachos), los catálogos y la administración.',
            lado: 'right',
        },
        {
            elemento: 'atajos',
            icono: Zap,
            titulo: 'Atajos',
            descripcion:
                'Agenda mantenimientos, calibraciones y despachos, abre la agenda, importa datos y revisa tus notificaciones desde cualquier pantalla. El globito indica cuántos hay pendientes.',
        },
        {
            elemento: 'pestanas',
            icono: Gauge,
            titulo: 'Resumen e indicadores',
            descripcion:
                'Cambia entre el resumen de los equipos y los indicadores de tiempos de atención, desempeño de los técnicos y cumplimiento.',
        },
        {
            elemento: 'tarjetas',
            icono: LayoutGrid,
            titulo: 'Estado de los equipos',
            descripcion:
                'Cuántos equipos están al día, próximos a vencer o vencidos. Con Ver abres la lista de esos equipos.',
        },
        PASO_AYUDA,
    ],
};

export const RECORRIDO_OBJETIVOS: Recorrido = {
    clave: 'objetivos',
    pasos: [
        {
            icono: Target,
            titulo: 'Objetivos',
            descripcion:
                'Define las metas de cada usuario y los objetivos con los que el dashboard compara sus indicadores.',
        },
        {
            elemento: 'pestanas',
            icono: LayoutGrid,
            titulo: 'Por usuario o del dashboard',
            descripcion:
                'En Por usuario fijas las metas de cada persona; en Dashboard, los objetivos de cada indicador por año.',
        },
        ...PASOS_TABLA,
    ],
};

export const RECORRIDO_EQUIPOS: Recorrido = recorridoLista({
    clave: 'equipos',
    icono: Wrench,
    titulo: 'Equipos',
    descripcion:
        'Todos los equipos de metrología del laboratorio, con su ubicación, cliente y estado.',
    nuevo: 'un equipo nuevo',
    pasos: [
        {
            elemento: 'tarjetas',
            icono: LayoutGrid,
            titulo: 'Resumen de equipos',
            descripcion:
                'Cuántos equipos son de clientes y cuántos del laboratorio (patrones de referencia), por estado y por tipo.',
        },
        {
            elemento: 'tarjeta-equipos-tipo',
            icono: ListChecks,
            titulo: 'Filtra con las casillas',
            descripcion:
                'Tipo de equipo muestra la cantidad de cada opción. Marca o desmarca sus casillas y la lista se filtra al instante; la tarjeta toma el color de lo que elijas.',
        },
        {
            elemento: 'tarjeta-equipos-laboratorio',
            icono: ShieldCheck,
            titulo: 'Equipos clientes y del laboratorio',
            descripcion:
                'Equipos clientes cuenta los que no son patrón de referencia y Equipos laboratorio, los patrones. Lo mismo con Equipos activos e inactivos. Ver filtra la lista; pulsándolo otra vez vuelves a verlos todos.',
        },
        {
            elemento: 'subir-documentacion',
            icono: FileUp,
            titulo: 'Sube documentación',
            descripcion:
                'Carga de una vez los documentos (certificados, manuales...) de varios equipos.',
        },
    ],
});

export const RECORRIDO_INGRESOS: Recorrido = recorridoLista({
    clave: 'ingresos',
    icono: PackageCheck,
    titulo: 'Ingresos',
    descripcion:
        'Cada vez que un cliente entrega equipos al laboratorio se registra un ingreso. Al recibirlo, sus equipos quedan listos para agendar el servicio.',
    nuevo: 'la llegada de equipos de un cliente',
    pasos: [PASO_TARJETAS_ESTADO],
});

export const RECORRIDO_MANTENIMIENTOS: Recorrido = recorridoLista({
    clave: 'mantenimientos',
    icono: ClipboardCheck,
    titulo: 'Mantenimientos',
    descripcion:
        'Los mantenimientos agendados, con su técnico, estado y novedad. Se agendan con el atajo del encabezado.',
    pasos: [PASO_PESTANAS_TERCERO, PASO_TARJETAS_ESTADO],
});

export const RECORRIDO_CALIBRACIONES: Recorrido = recorridoLista({
    clave: 'calibraciones',
    icono: Gauge,
    titulo: 'Calibraciones',
    descripcion:
        'Las calibraciones agendadas, con su técnico, estado y resultados. Se agendan con el atajo del encabezado.',
    pasos: [PASO_PESTANAS_TERCERO, PASO_TARJETAS_ESTADO],
});

export const RECORRIDO_DESPACHOS: Recorrido = recorridoLista({
    clave: 'despachos',
    icono: Truck,
    titulo: 'Despachos',
    descripcion:
        'La devolución de los equipos al cliente cuando termina su servicio: quién entrega, quién recibe y si la entrega ya se recibió.',
    pasos: [PASO_TARJETAS_ESTADO],
});

export const RECORRIDO_CLIENTES: Recorrido = recorridoLista({
    clave: 'clientes',
    icono: Contact,
    titulo: 'Clientes',
    descripcion:
        'Los clientes del laboratorio. Desde aquí también les das acceso al portal, donde consultan sus equipos.',
    nuevo: 'un cliente',
    pasos: [
        {
            elemento: 'asignar-bahias',
            icono: MapPin,
            titulo: 'Asigna bahías',
            descripcion:
                'Elige qué bahías ve cada cliente en su seguimiento, sin ir a la página de Bahías.',
        },
    ],
});

export const RECORRIDO_AREAS: Recorrido = recorridoLista({
    clave: 'areas',
    icono: MapPin,
    titulo: 'Áreas',
    descripcion:
        'Las áreas donde se ubican los equipos. Cada área se divide en bahías.',
    nuevo: 'un área',
});

export const RECORRIDO_BAHIAS: Recorrido = recorridoLista({
    clave: 'bahias',
    icono: MapPin,
    titulo: 'Bahías',
    descripcion:
        'Las bahías dentro de cada área. Sirven para ubicar los equipos y para decidir qué ve cada usuario y cada cliente.',
    nuevo: 'una bahía',
    pasos: [
        {
            elemento: 'asignar-usuarios',
            icono: Users,
            titulo: 'Asigna usuarios',
            descripcion:
                'Elige qué bahías atiende cada usuario del laboratorio.',
        },
        {
            elemento: 'asignar-clientes',
            icono: Contact,
            titulo: 'Asigna clientes',
            descripcion: 'Elige qué bahías ve cada cliente en su seguimiento.',
        },
    ],
});

export const RECORRIDO_NOVEDADES: Recorrido = recorridoLista({
    clave: 'novedades',
    icono: TriangleAlert,
    titulo: 'Novedades',
    descripcion:
        'Las novedades que se pueden reportar en ingresos, mantenimientos, calibraciones y salidas (un equipo golpeado, sin accesorios...).',
    nuevo: 'una novedad',
});

export const RECORRIDO_RECORDATORIO: Recorrido = {
    clave: 'recordatorio',
    pasos: [
        {
            icono: BellRing,
            titulo: 'Recordatorios',
            descripcion:
                'Envía por correo un PDF con los equipos vencidos y los programados, a mano o de forma automática.',
        },
        {
            elemento: 'pestanas',
            icono: ListChecks,
            titulo: 'Configura, revisa y consulta',
            descripcion:
                'En Configuración eliges a quién y cada cuánto se envía; en Contenido ves qué equipos lleva; en Historial, los envíos anteriores.',
        },
        PASO_AYUDA,
    ],
};

/** Los catálogos comparten recorrido: se muestra solo en el primero que se abra. */
function recorridoCatalogo(
    titulo: string,
    descripcion: string,
    nuevo: string,
): Recorrido {
    return recorridoLista({
        clave: 'catalogo',
        icono: BookOpen,
        titulo,
        descripcion: `${descripcion} Es un catálogo: lo que registres aquí aparece como opción en los formularios.`,
        nuevo,
    });
}

export const RECORRIDO_FABRICANTES = recorridoCatalogo(
    'Fabricantes',
    'Los fabricantes de los equipos.',
    'un fabricante',
);

export const RECORRIDO_TIPOS_EQUIPO = recorridoCatalogo(
    'Tipos de equipo',
    'La clasificación de los equipos por tipo.',
    'un tipo de equipo',
);

export const RECORRIDO_TIPOS_MAGNITUD = recorridoCatalogo(
    'Tipos de magnitud',
    'Las magnitudes que miden los equipos.',
    'un tipo de magnitud',
);

export const RECORRIDO_UNIDADES_MEDIDA = recorridoCatalogo(
    'Unidades de medida',
    'Las unidades que usan los equipos y las mediciones.',
    'una unidad de medida',
);

export const RECORRIDO_ALCANCES_MEDICION = recorridoCatalogo(
    'Alcances de medición',
    'Los alcances de cada tipo de equipo, con sus valores de EMP e incertidumbre.',
    'un alcance',
);

export const RECORRIDO_PROCEDIMIENTOS = recorridoCatalogo(
    'Procedimientos de calibración',
    'Los procedimientos que usan las calibraciones.',
    'un procedimiento',
);

export const RECORRIDO_ITEMS = recorridoCatalogo(
    'Ítems',
    'Los ítems de consumo y repuestos que se usan en los servicios.',
    'un ítem',
);

export const RECORRIDO_EMPRESAS_TERCERAS = recorridoCatalogo(
    'Laboratorios terceros',
    'Los laboratorios externos a los que se envían mantenimientos o calibraciones.',
    'un laboratorio',
);

export const RECORRIDO_USUARIOS: Recorrido = recorridoLista({
    clave: 'usuarios',
    icono: UserPlus,
    titulo: 'Usuarios',
    descripcion:
        'Las cuentas de las personas de tu laboratorio. El rol de cada una define qué puede ver y hacer.',
    nuevo: 'un usuario',
});

export const RECORRIDO_ROLES: Recorrido = recorridoLista({
    clave: 'roles',
    icono: ShieldCheck,
    titulo: 'Roles',
    descripcion:
        'Un rol es un conjunto de permisos. Cada usuario tiene uno, y con él ve solo los módulos y botones que le corresponden.',
    nuevo: 'un rol',
});

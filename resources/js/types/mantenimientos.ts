import type { VersionDocumento } from "./versiones-documento";

import type {
    EquipoFichaTecnica,
    TipoMantenimientoProgramacion,
} from "./equipos";

export type EstadoMantenimiento =
    "PENDIENTE" | "EN_PROCESO" | "FALTA_REPUESTOS" | "FINALIZADO";

export type EstadoEquipoMantenimiento = "OPERATIVO" | "FUERA_DE_SERVICIO";
/** Cómo llegó el equipo al mantenimiento (el "fuera de servicio" es solo para el final). */
export type EstadoInicialEquipo = "OPERATIVO" | "INOPERATIVO";
export type NivelRiesgo = "ALTO" | "MEDIO" | "BAJO";

export type MantenimientoOption = {
    id: number;
    nombre: string;
};

export type MantenimientoItemOption = {
    id: number;
    codigo: string;
    nombre: string;
    /** Entradas recibidas menos salidas del ítem. */
    stock: number;
    /** Precio vigente del ítem (0 si no tiene). */
    precio_unitario: number;
};

/** Item del checklist, copiado del tipo de equipo al agendar el mantenimiento. */
export type MantenimientoCheckListItem = {
    id: number;
    nombre: string;
    cumple: boolean;
    observacion: string | null;
};

export type MantenimientoDefecto = {
    id: number;
    defecto_identificado: string;
    nivel_riesgo: NivelRiesgo;
    accion_correctiva: string | null;
};

/** Un ítem (repuesto/insumo) usado durante el mantenimiento. */
export type MantenimientoItemUsado = {
    id: number;
    item_codigo: string;
    item_nombre: string;
    cantidad: string;
    /** Falso si al registrarlo el ítem no tenía stock. */
    con_stock: boolean;
    /** Precio del ítem al momento de usarlo: no cambia si luego se actualiza. */
    precio_unitario: number;
    subtotal: number;
};

export type MantenimientoComentario = {
    id: number;
    comentario: string;
    autor: string;
    fecha: string;
};

export type MantenimientoFoto = {
    id: number;
    imagen_url: string;
    descripcion: string | null;
};

/**
 * Un mantenimiento, creado desde "Agendar Mantenimiento" (ver OrdenTrabajoController).
 * No se crea desde este módulo: solo se edita o elimina.
 */
export type Mantenimiento = {
    /** El equipo está activo; si no, el registro se muestra tachado (ver CLASE_FILA_EQUIPO_INACTIVO). */
    equipo_activo: boolean;
    id: number;
    orden_trabajo_id: number;
    orden_trabajo_codigo: string;
    tipo_mantenimiento: TipoMantenimientoProgramacion;
    fecha_mantenimiento: string;
    /** Día para el que se agendó. */
    fecha_programada: string | null;
    /** Día en que realmente se terminó; nulo mientras no termina. */
    fecha_realizacion: string | null;
    descripcion: string | null;
    estado_inicial_equipo: EstadoInicialEquipo | null;
    /** Cómo se recibió el equipo antes del mantenimiento. */
    observaciones_estado_inicial: string | null;
    estado_final_equipo: EstadoEquipoMantenimiento | null;
    estado_mantenimiento: EstadoMantenimiento;
    tecnico_id: number;
    tecnico_nombre: string;
    firmado: boolean;
    novedad_id: number | null;
    novedad_nombre: string | null;
    /** Fecha/hora ISO en que se inició el tiempo_servicio en curso, o null si no hay uno. */
    tiempo_servicio_inicio: string | null;
    /** Duración total de los tiempos de servicio ya cerrados, sin segundos ("1d 4h", "2h 16m"), o null si no hay. */
    duracion: string | null;
    equipo: {
        codigo: string;
        modelo: string;
        numero_serie: string;
        tipo_tecnologia: string;
        ficha_tecnica: EquipoFichaTecnica | null;
        fabricante: { nombre: string };
        tipo_equipo: { nombre: string; tipo_mantenimiento: string };
        cliente: { nombre: string } | null;
    };
    checklist: MantenimientoCheckListItem[];
    defectos: MantenimientoDefecto[];
    items_usados: MantenimientoItemUsado[];
    comentarios: MantenimientoComentario[];
    galeria: MantenimientoFoto[];
    /** Los PDF emitidos, del original a la corrección más reciente. */
    versiones: VersionDocumento[];
};

export type MantenimientoOptions = {
    tecnicos: MantenimientoOption[];
    novedadesMantenimiento: MantenimientoOption[];
    items: MantenimientoItemOption[];
};

/** Servicio (de mantenimiento o calibración) realizado por una empresa tercera. */
export type ServicioTerceroListado = {
    /** El equipo está activo; si no, el registro se muestra tachado (ver CLASE_FILA_EQUIPO_INACTIVO). */
    equipo_activo: boolean;
    id: number;
    tipo_servicio: "MANTENIMIENTO" | "CALIBRACION";
    /** Solo en servicios de mantenimiento; opcional. */
    codigo_compra: string | null;
    codigo_despacho: string | null;
    /** N° del certificado o informe que entregó el tercero. */
    numero_certificado: string | null;
    /** Día en que el tercero hizo el servicio (Y-m-d). */
    fecha_servicio: string | null;
    fecha: string;
    /** Día para el que se agendó. */
    fecha_programada: string | null;
    /** Día en que realmente se terminó; nulo mientras no termina. */
    fecha_realizacion: string | null;
    /** Certificado inicial de un patrón, subido desde el equipo: no tiene orden de trabajo. Solo aparece en el historial del equipo. */
    es_patron_inicial: boolean;
    orden_trabajo_codigo: string | null;
    equipo_codigo: string;
    equipo_modelo: string;
    equipo_tipo: string | null;
    /** Tipo de mantenimiento del tipo de equipo: A o B. */
    equipo_clase: string | null;
    equipo_serie: string | null;
    cliente_nombre: string | null;
    empresa_tercero_id: number;
    empresa_tercero_nombre: string;
    pdf_url: string | null;
    tiempo_servicio_inicio: string | null;
    estado_servicio: "PENDIENTE" | "EN_PROCESO" | "FINALIZADO";
    estado_final_equipo: "APROBADO" | "FUERA_DE_SERVICIO" | null;
    re_agendar: boolean;
};

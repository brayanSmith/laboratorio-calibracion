import type { VersionDocumento } from './versiones-documento';

import type { EquipoFichaTecnica } from './equipos';

export type EstadoCalibracion =
    | 'PENDIENTE'
    | 'EN_PROCESO'
    | 'FINALIZADO'
    | 'DEVOLVER_MANTENIMIENTO'
    | 'FUERA_DE_SERVICIO';

export type CalibracionOption = {
    id: number;
    nombre: string;
};

/** Equipo patrón de referencia que se puede agregar a la trazabilidad de una calibración. */
export type PatronReferenciaOption = CalibracionOption & {
    /** Código del equipo: el ID que sale en el certificado. */
    codigo: string;
    descripcion: string;
    modelo: string;
    numero_serie: string;
    activo: boolean;
    /** Su certificado de calibración más reciente (o el inicial); null si no tiene. */
    certificado: {
        numero: string;
        url: string;
    } | null;
};

/** Área del equipo, que se usa como solicitante de la calibración. */
export type CalibracionAreaEquipo = {
    /** "CRC - Centro de Reparación de Componentes". */
    etiqueta: string;
    direccion: string | null;
    descripcion: string | null;
};

/**
 * Una fila de resultados de la calibración, creada al agendar según el
 * detalle_medicion_alcance del equipo (ver
 * CrearDetallesMedicionCalibracion). valor_referencia,
 * unidad_simbolo, emp e incertidumbre son datos de referencia conocidos de antemano; el
 * resto se completa cuando se realiza la medición real.
 */
export type CalibracionDetalleMedicion = {
    id: number;
    valor_referencia: string;
    unidad_simbolo: string;
    valor_instrumento: string | null;
    error_encontrado: string | null;
    emp: string;
    incertidumbre: string;
    error_porcentaje: string | null;
    emp_porcentaje: string | null;
    emp_porcentaje_positivo: string | null;
    emp_porcentaje_negativo: string | null;
    /** APROBADO si error_encontrado <= emp, NO_APROBADO si no. Calculado en el servidor. */
    resultado_calibracion: 'APROBADO' | 'NO_APROBADO' | null;
};

/**
 * Una calibración, creada desde "Agendar Calibraciones" (ver OrdenTrabajoController).
 * No se crea desde este módulo: solo se edita o elimina. laboratorio/solicitante/
 * procedimiento/novedad quedan nulos hasta que se realiza la calibración.
 */
export type Calibracion = {
    /** El equipo está activo; si no, el registro se muestra tachado (ver CLASE_FILA_EQUIPO_INACTIVO). */
    equipo_activo: boolean;
    id: number;
    orden_trabajo_id: number;
    orden_trabajo_codigo: string;
    fecha_calibracion: string;
    /** Día para el que se agendó. */
    fecha_programada: string | null;
    /** Día en que realmente se terminó; nulo mientras no termina. */
    fecha_realizacion: string | null;
    laboratorio_nombre: string | null;
    solicitante_id: number | null;
    solicitante_nombre: string | null;
    tecnico_id: number;
    tecnico_nombre: string;
    temperatura: string | null;
    humedad: string | null;
    procedimiento_id: number | null;
    procedimiento_nombre: string | null;
    /** IDs de los equipos patrón de referencia usados (tabla de trazabilidad del certificado). */
    trazabilidad: number[];
    /** Los patrones de la trazabilidad con sus datos y su certificado vigente, para el detalle. */
    patrones_trazabilidad: PatronReferenciaOption[];
    ajustes_requeridos: boolean;
    estado_calibracion: EstadoCalibracion;
    /** true = Aprobado, false = No aprobado; se define al finalizar. */
    resultado_calibracion: boolean | null;
    firmado: boolean;
    /** El certificado es el PDF adjunto de un banco externo, no uno generado con la medición. */
    certificado_externo: boolean;
    novedad_id: number | null;
    novedad_nombre: string | null;
    /** ISO string de cuándo se inició el tiempo_servicio en curso, o null si no hay uno. */
    tiempo_servicio_inicio: string | null;
    equipo: {
        codigo: string;
        modelo: string;
        numero_serie: string;
        tipo_tecnologia: string;
        ficha_tecnica: EquipoFichaTecnica | null;
        fabricante: { nombre: string };
        tipo_equipo: { id: number; nombre: string; tipo_mantenimiento: string };
        cliente: { nombre: string } | null;
        area: CalibracionAreaEquipo | null;
    };
    detalles_medicion: CalibracionDetalleMedicion[];
    /**
     * El alcance de medición del equipo (tipo, modelo y alcance de indicación), con su
     * precisión y unidad, y si ya está registrado; null si el equipo no tiene alcance de
     * indicación en su especificación técnica.
     */
    alcance_medicion: CalibracionAlcanceMedicion | null;
    /** Los PDF emitidos, del original a la corrección más reciente. */
    versiones: VersionDocumento[];
};

export type CalibracionAlcanceMedicion = {
    tipo_equipo_id: number;
    modelo: string;
    alcance_indicacion: string;
    precision: string | null;
    unidad_medida_id: number | null;
    registrado: boolean;
};

export type CalibracionOptions = {
    /** Nombre del laboratorio propio (configurado en Empresa): el de las calibraciones locales. */
    laboratorioPropio: string | null;
    procedimientos: CalibracionOption[];
    /** Equipos marcados como patrón de referencia, para elegir la trazabilidad. */
    patronesReferencia: PatronReferenciaOption[];
    novedadesCalibracion: CalibracionOption[];
    /** Unidades de medida, para crear el alcance de medición del equipo si le falta. */
    unidadesMedida: (CalibracionOption & { simbolo: string })[];
};

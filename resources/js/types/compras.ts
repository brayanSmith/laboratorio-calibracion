/** Estado de una compra y de cada ítem; se calcula en el servidor (ver EstadoCompra). */
export type EstadoCompra =
    | 'SOLPED_SIN_LIBERAR'
    | 'OC_PENDIENTE'
    | 'ENTREGA_PENDIENTE'
    | 'ENTREGA_PARCIAL'
    | 'ENTREGA_FINALIZADA';

export type DetalleCompra = {
    id: number;
    /** Posición del ítem en la compra, de 10 en 10 (10, 20, 30...). */
    indice: number;
    item_id: number;
    item_codigo: string;
    item_nombre: string;
    cantidad_solicitada: number;
    cantidad_recibida: number | null;
    /** OC en la que quedó el ítem; los ítems de una Solped pueden ir en OC distintas. */
    numero_oc: string | null;
    fecha_liberacion_oc: string | null;
    /** Nota de ingreso con que llegó el ítem; en entregas parciales puede ser otra que la de la compra. */
    nota_ingreso: string | null;
    fecha_estimada_entrega: string | null;
    fecha_recepcion: string | null;
    estado_item: EstadoCompra;
};

export type Compra = {
    id: number;
    solped: string;
    cod_solicitante: string;
    fecha_liberacion_solped: string | null;
    numero_oc: string | null;
    fecha_liberacion_oc: string | null;
    nota_ingreso: string | null;
    fecha_estimada_entrega: string | null;
    /** Se registra al editar, después de la nota de ingreso. */
    fecha_recepcion: string | null;
    estado_compra: EstadoCompra;
    /** Día en que se registró la compra. */
    fecha: string;
    detalles: DetalleCompra[];
};

export type CompraItemOption = {
    id: number;
    codigo: string;
    nombre: string;
};

export type EstadoCompraOption = {
    value: EstadoCompra;
    label: string;
};

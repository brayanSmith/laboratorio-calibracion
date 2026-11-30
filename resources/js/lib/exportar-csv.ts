/** Una columna del archivo exportado: su título y cómo se saca su valor de cada fila. */
export type ColumnaExportar<TFila> = {
    titulo: string;
    valor: (fila: TFila) => string | number | null | undefined;
};

/** Un valor como celda CSV: entre comillas si trae separador, comillas o saltos de línea. */
function celda(valor: string | number | null | undefined): string {
    const texto = valor === null || valor === undefined ? '' : String(valor);

    return /[";\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}

/**
 * Descarga las filas como CSV separado por ";" y con BOM (como las plantillas de
 * importación), para que Excel en español lo abra en columnas y con tildes.
 */
export function descargarCsv<TFila>(
    archivo: string,
    columnas: ColumnaExportar<TFila>[],
    filas: TFila[],
): void {
    const lineas = [
        columnas.map((columna) => celda(columna.titulo)).join(';'),
        ...filas.map((fila) =>
            columnas.map((columna) => celda(columna.valor(fila))).join(';'),
        ),
    ];
    const enlace = document.createElement('a');

    enlace.href = URL.createObjectURL(
        new Blob(['﻿' + lineas.join('\r\n')], {
            type: 'text/csv;charset=utf-8',
        }),
    );
    enlace.download = `${archivo}.csv`;
    enlace.click();
    URL.revokeObjectURL(enlace.href);
}

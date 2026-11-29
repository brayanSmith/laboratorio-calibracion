import { driver } from 'driver.js';
import type { Driver, DriveStep, PopoverDOM } from 'driver.js';
import 'driver.js/dist/driver.css';
import { Lightbulb } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { createElement } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

/**
 * Un paso de un recorrido guiado. `elemento` es el valor del atributo `data-tour` que se
 * resalta; sin él, el paso se muestra centrado (para una bienvenida, por ejemplo).
 */
export type PasoRecorrido = {
    elemento?: string;
    titulo: string;
    descripcion: string;
    /** Ícono del globo; sin él va una bombilla. */
    icono?: LucideIcon;
    lado?: 'top' | 'right' | 'bottom' | 'left';
};

/**
 * Un recorrido guiado de una página o de una modal. La `clave` es la que se guarda como
 * vista en el servidor (ver RecorridoPortal): cambiarla hace que se vuelva a mostrar.
 */
export type Recorrido = {
    clave: string;
    pasos: PasoRecorrido[];
};

/** Busca el elemento de un paso; null si no está en pantalla. */
export type BuscarElemento = (elemento: string) => Element | null;

/**
 * El primer elemento con ese `data-tour` que se ve: la misma pieza puede estar dos veces
 * (p. ej. el menú de arriba en la computadora y el de abajo en el celular) y solo una se
 * muestra. Un elemento oculto (display: none) no tiene rectángulos.
 */
export const buscarElementoVisible: BuscarElemento = (elemento) =>
    Array.from(
        document.querySelectorAll(`[data-tour="${CSS.escape(elemento)}"]`),
    ).find((nodo) => nodo.getClientRects().length > 0) ?? null;

/**
 * Los pasos de driver.js que se pueden mostrar ahora: se saltan los de elementos que no
 * están en pantalla (una sección vacía, una pieza que solo existe en el celular...), para
 * que el contador "2 de 5" no cuente pasos que nunca aparecen. El ícono va en `data`.
 */
export function pasosDisponibles(
    pasos: PasoRecorrido[],
    buscar: BuscarElemento = buscarElementoVisible,
): DriveStep[] {
    return pasos.flatMap((paso): DriveStep[] => {
        const comun = {
            popover: {
                title: paso.titulo,
                description: paso.descripcion,
                side: paso.lado,
            },
            data: { icono: paso.icono ?? Lightbulb },
        };

        if (paso.elemento === undefined) {
            return [
                {
                    ...comun,
                    popover: {
                        ...comun.popover,
                        popoverClass: 'recorrido-popover recorrido-centrado',
                    },
                },
            ];
        }

        const elemento = buscar(paso.elemento);

        return elemento ? [{ ...comun, element: elemento }] : [];
    });
}

/** El SVG de cada ícono, ya dibujado (driver.js arma su globo con DOM, no con React). */
const svgDeIconos = new Map<LucideIcon, string>();

function svgDeIcono(icono: LucideIcon): string {
    let svg = svgDeIconos.get(icono);

    if (svg === undefined) {
        const contenedor = document.createElement('div');
        const raiz = createRoot(contenedor);
        flushSync(() =>
            raiz.render(createElement(icono, { 'aria-hidden': true })),
        );
        svg = contenedor.innerHTML;
        raiz.unmount();
        svgDeIconos.set(icono, svg);
    }

    return svg;
}

function nodo(clase: string, html = ''): HTMLElement {
    const elemento = document.createElement('div');
    elemento.className = clase;
    elemento.innerHTML = html;

    return elemento;
}

/**
 * Viste el globo de driver.js con una cabecera: el ícono del paso y, a su lado, "Paso 2 de 5"
 * con una pista de avance que se llena desde el paso anterior.
 */
function decorarGlobo(
    globo: PopoverDOM,
    indice: number,
    total: number,
    icono: LucideIcon,
): void {
    // driver.js puede reusar el mismo globo entre pasos: se quita lo del paso anterior.
    globo.wrapper
        .querySelectorAll('.recorrido-cabecera')
        .forEach((anterior) => anterior.remove());

    const avance = nodo('recorrido-avance');
    avance.append(
        nodo(
            'recorrido-paso',
            total > 1 ? `Paso ${indice + 1} de ${total}` : 'Ayuda',
        ),
    );

    if (total > 1) {
        const pista = nodo('recorrido-pista', '<span></span>');
        const relleno = pista.firstElementChild as HTMLElement;
        pista.setAttribute('aria-hidden', 'true');
        relleno.style.width = `${(indice / total) * 100}%`;
        requestAnimationFrame(() => {
            relleno.style.width = `${((indice + 1) / total) * 100}%`;
        });
        avance.append(pista);
    }

    const cabecera = nodo('recorrido-cabecera');
    cabecera.append(nodo('recorrido-icono', svgDeIcono(icono)), avance);
    globo.title.before(cabecera);
}

/**
 * Arma un recorrido de driver.js en español y con los colores de la app, o null si no hay
 * ningún paso que mostrar. El que lo llama lo inicia con `drive()`.
 */
export function crearRecorrido(
    recorrido: Recorrido,
    alTerminar?: () => void,
): Driver | null {
    const pasos = pasosDisponibles(recorrido.pasos);

    if (pasos.length === 0) {
        return null;
    }

    return driver({
        steps: pasos,
        showProgress: false,
        nextBtnText: 'Siguiente →',
        prevBtnText: '← Anterior',
        doneBtnText: '¡Entendido!',
        closeBtnLabel: 'Cerrar recorrido',
        popoverClass: 'recorrido-popover',
        popoverOffset: 18,
        stagePadding: 10,
        stageRadius: 12,
        overlayOpacity: 0.65,
        smoothScroll: true,
        onPopoverRender: (globo, { driver: actual }) => {
            const indice = actual.getActiveIndex() ?? 0;
            const icono =
                (pasos[indice]?.data?.icono as LucideIcon | undefined) ??
                Lightbulb;

            decorarGlobo(globo, indice, pasos.length, icono);
        },
        onDestroyed: () => alTerminar?.(),
    });
}

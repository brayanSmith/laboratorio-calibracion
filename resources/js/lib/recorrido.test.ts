import { describe, expect, it } from 'vite-plus/test';
import { pasosDisponibles } from '@/lib/recorrido';
import type { BuscarElemento } from '@/lib/recorrido';

const tabla = { id: 'tabla' } as unknown as Element;
const soloLaTabla: BuscarElemento = (elemento) =>
    elemento === 'tabla' ? tabla : null;

describe('pasosDisponibles', () => {
    it('se salta los pasos cuyo elemento no está en pantalla', () => {
        const pasos = pasosDisponibles(
            [
                { elemento: 'tabla', titulo: 'Tabla', descripcion: 'A' },
                {
                    elemento: 'filtros-movil',
                    titulo: 'Filtros',
                    descripcion: 'B',
                },
            ],
            soloLaTabla,
        );

        expect(pasos).toHaveLength(1);
        expect(pasos[0].element).toBe(tabla);
        expect(pasos[0].popover?.title).toBe('Tabla');
    });

    it('mantiene los pasos sin elemento, que se muestran centrados', () => {
        const pasos = pasosDisponibles(
            [{ titulo: 'Bienvenido', descripcion: 'Hola' }],
            soloLaTabla,
        );

        expect(pasos).toHaveLength(1);
        expect(pasos[0].element).toBeUndefined();
        expect(pasos[0].popover?.title).toBe('Bienvenido');
        expect(pasos[0].popover?.popoverClass).toContain('recorrido-centrado');
    });
});

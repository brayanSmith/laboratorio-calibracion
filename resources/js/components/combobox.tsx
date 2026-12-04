import { Check, ChevronsUpDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Spinner } from '@/components/ui/spinner';
import { cn } from '@/lib/utils';

export type ComboboxOption = {
    id: number | string;
    label: string;
    /** Texto corto en rojo al lado de la opción (ej. "Inactiva el equipo"). */
    aviso?: string;
    /** Etiqueta corta en ámbar al lado de la opción (ej. "Motivo cancelación"). */
    insignia?: string;
    /** No se puede elegir: se muestra atenuada. */
    disabled?: boolean;
};

type Props = {
    id?: string;
    name?: string;
    value?: string;
    onValueChange?: (value: string) => void;
    options: ComboboxOption[];
    placeholder?: string;
    searchPlaceholder?: string;
    emptyMessage?: string;
    disabled?: boolean;
    /** Muestra un spinner mientras se cargan las opciones desde el servidor. */
    loading?: boolean;
    className?: string;
};

// A partir de este número de opciones se muestra el buscador; con pocas
// opciones basta con desplazarse por la lista.
const UMBRAL_BUSCADOR = 10;

/**
 * Select con buscador (Popover + Command) para listas largas. Se comporta
 * como un <Select> normal: pásale `name` para que su valor viaje con el
 * formulario.
 */
export default function Combobox({
    id,
    name,
    value,
    onValueChange,
    options,
    placeholder = 'Selecciona una opción',
    searchPlaceholder = 'Buscar...',
    emptyMessage = 'Sin resultados.',
    disabled,
    loading = false,
    className,
}: Props) {
    const [open, setOpen] = useState(false);
    const triggerRef = useRef<HTMLButtonElement>(null);
    const [triggerWidth, setTriggerWidth] = useState<number>();

    useEffect(() => {
        if (open && triggerRef.current) {
            setTriggerWidth(triggerRef.current.offsetWidth);
        }
    }, [open]);

    const seleccionado = options.find(
        (option) => option.id.toString() === value,
    );

    return (
        <>
            {name ? (
                <input type="hidden" name={name} value={value ?? ''} />
            ) : null}
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        ref={triggerRef}
                        id={id}
                        type="button"
                        variant="outline"
                        role="combobox"
                        aria-expanded={open}
                        disabled={disabled || loading}
                        aria-busy={loading || undefined}
                        // El texto elegido se parte en varias líneas si es largo, en vez de
                        // cortarse o salirse del campo: la altura crece con él.
                        className={cn(
                            'h-auto min-h-9 w-full min-w-0 justify-between py-2 text-left font-normal whitespace-normal',
                            !seleccionado && 'text-muted-foreground',
                            className,
                        )}
                    >
                        <span className="min-w-0 flex-1 text-left break-words">
                            {loading
                                ? 'Cargando opciones...'
                                : (seleccionado?.label ?? placeholder)}
                        </span>
                        {loading ? (
                            <Spinner className="ml-2 shrink-0 opacity-50" />
                        ) : (
                            <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
                        )}
                    </Button>
                </PopoverTrigger>
                <PopoverContent
                    className="p-0"
                    style={{ width: triggerWidth }}
                    align="start"
                >
                    <Command>
                        {options.length > UMBRAL_BUSCADOR ? (
                            <CommandInput placeholder={searchPlaceholder} />
                        ) : null}
                        <CommandList>
                            <CommandEmpty>{emptyMessage}</CommandEmpty>
                            <CommandGroup>
                                {options.map((option) => (
                                    <CommandItem
                                        key={option.id}
                                        value={option.label}
                                        disabled={option.disabled}
                                        onSelect={() => {
                                            onValueChange?.(
                                                option.id.toString(),
                                            );
                                            setOpen(false);
                                        }}
                                    >
                                        <Check
                                            className={cn(
                                                'mr-2 size-4',
                                                option.id.toString() === value
                                                    ? 'opacity-100'
                                                    : 'opacity-0',
                                            )}
                                        />
                                        <span className="min-w-0 flex-1 break-words">
                                            {option.label}
                                        </span>
                                        {option.insignia ? (
                                            <span className="ml-2 shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                                                {option.insignia}
                                            </span>
                                        ) : null}
                                        {option.aviso ? (
                                            <span className="ml-2 shrink-0 rounded bg-red-100 px-1.5 py-0.5 text-xs font-medium text-red-700 dark:bg-red-950 dark:text-red-300">
                                                {option.aviso}
                                            </span>
                                        ) : null}
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        </CommandList>
                    </Command>
                </PopoverContent>
            </Popover>
        </>
    );
}

import { Form } from '@inertiajs/react';
import CompraController from '@/actions/App/Modules/Compras/Http/Controllers/CompraController';
import CompraFormFields from '@/components/compras/compra-form-fields';
import EstadoCompraBadge from '@/components/compras/estado-compra-badge';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import type { Compra, CompraItemOption } from '@/types';

type Props = {
    compra: Compra | null;
    items: CompraItemOption[];
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/**
 * Edita la compra a medida que avanza: liberación de la Solped, OC y lo recibido de cada
 * ítem.
 */
export default function EditCompraModal({
    compra,
    items,
    open,
    onOpenChange,
}: Props) {
    if (!compra) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                <Form
                    key={`${compra.id}-${String(open)}`}
                    {...CompraController.update.form(compra.id)}
                    className="space-y-6"
                    onSuccess={() => onOpenChange(false)}
                >
                    {({ errors, processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex flex-wrap items-center gap-2">
                                    Compra {compra.solped}
                                    <EstadoCompraBadge
                                        estado={compra.estado_compra}
                                    />
                                </DialogTitle>
                                <DialogDescription>
                                    Registra la liberación de la Solped, la OC y
                                    lo recibido de cada ítem.
                                </DialogDescription>
                            </DialogHeader>

                            <CompraFormFields
                                compra={compra}
                                items={items}
                                errors={errors}
                            />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>

                                <Button
                                    type="submit"
                                    loading={processing}
                                    data-test="compra-edit-submit"
                                >
                                    Guardar cambios
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

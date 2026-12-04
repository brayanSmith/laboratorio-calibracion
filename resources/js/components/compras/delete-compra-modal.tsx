import { Form } from '@inertiajs/react';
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
import { destroy } from '@/routes/compras';
import type { Compra } from '@/types';

type Props = {
    compra: Compra | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

export default function DeleteCompraModal({
    compra,
    open,
    onOpenChange,
}: Props) {
    if (!compra) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent>
                <Form
                    key={String(open)}
                    {...destroy.form(compra.id)}
                    onSuccess={() => onOpenChange(false)}
                >
                    {({ processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle>¿Eliminar compra?</DialogTitle>
                                <DialogDescription>
                                    Esta acción eliminará la compra de la Solped{' '}
                                    <strong>"{compra.solped}"</strong> y sus
                                    ítems. Solo es posible si aún no se ha
                                    recibido ningún ítem.
                                </DialogDescription>
                            </DialogHeader>

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>

                                <Button
                                    variant="destructive"
                                    type="submit"
                                    data-test="compra-delete-confirm"
                                    loading={processing}
                                >
                                    Eliminar compra
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

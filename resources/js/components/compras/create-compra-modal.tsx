import { Form } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import CompraController from '@/actions/App/Modules/Compras/Http/Controllers/CompraController';
import CompraFormFields from '@/components/compras/compra-form-fields';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import type { CompraItemOption } from '@/types';

type Props = PropsWithChildren<{
    items: CompraItemOption[];
}>;

export default function CreateCompraModal({ items, children }: Props) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-5xl">
                <Form
                    key={String(open)}
                    {...CompraController.store.form()}
                    className="space-y-6"
                    onSuccess={() => setOpen(false)}
                >
                    {({ errors, processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle>Nueva compra</DialogTitle>
                                <DialogDescription>
                                    Registra la Solped y los ítems que se van a
                                    comprar. El estado se calcula solo con los
                                    datos que registres.
                                </DialogDescription>
                            </DialogHeader>

                            <CompraFormFields items={items} errors={errors} />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>

                                <Button
                                    type="submit"
                                    loading={processing}
                                    data-test="compra-create-submit"
                                >
                                    Guardar compra
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

import { Form } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { useState } from 'react';
import ClienteController from '@/actions/App/Modules/Catalogos/Http/Controllers/ClienteController';
import AccesoPortalCampos from '@/components/clientes/acceso-portal-campos';
import ClienteFormFields from '@/components/clientes/cliente-form-fields';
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

export default function CreateClienteModal({ children }: PropsWithChildren) {
    const [open, setOpen] = useState(false);

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{children}</DialogTrigger>
            <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
                <Form
                    key={String(open)}
                    {...ClienteController.store.form()}
                    className="space-y-6"
                    onSuccess={() => setOpen(false)}
                >
                    {({ errors, processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle>Nuevo cliente</DialogTitle>
                                <DialogDescription>
                                    Registra un cliente de tu laboratorio
                                </DialogDescription>
                            </DialogHeader>

                            <ClienteFormFields errors={errors} />

                            {/* De una vez su acceso al portal, sin otro paso. */}
                            <AccesoPortalCampos errors={errors} compacto />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>

                                <Button
                                    type="submit"
                                    loading={processing}
                                    data-test="cliente-create-submit"
                                >
                                    Guardar cliente
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

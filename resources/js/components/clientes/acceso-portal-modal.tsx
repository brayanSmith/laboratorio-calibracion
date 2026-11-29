import { Form } from '@inertiajs/react';
import { update } from '@/actions/App/Modules/Catalogos/Http/Controllers/ClientePortalController';
import AccesoPortalCampos from '@/components/clientes/acceso-portal-campos';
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
import { login } from '@/routes/portal';
import type { Cliente } from '@/types';

type Props = {
    cliente: Cliente | null;
    open: boolean;
    onOpenChange: (open: boolean) => void;
};

/**
 * El acceso del cliente al portal de clientes: si está habilitado, su usuario y una
 * contraseña nueva (escrita o generada), que se le puede enviar a su correo.
 */
export default function AccesoPortalModal({
    cliente,
    open,
    onOpenChange,
}: Props) {
    if (!cliente) {
        return null;
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                className="sm:max-w-lg"
                data-test="acceso-portal-modal"
            >
                <Form
                    key={`${cliente.id}-${String(open)}`}
                    {...update.form(cliente.id)}
                    options={{ preserveScroll: true }}
                    onSuccess={() => onOpenChange(false)}
                    className="space-y-5"
                >
                    {({ errors, processing }) => (
                        <>
                            <DialogHeader>
                                <DialogTitle>Acceso al portal</DialogTitle>
                                <DialogDescription>
                                    {cliente.nombre} podrá entrar en{' '}
                                    <span className="font-medium">
                                        {login().url}
                                    </span>{' '}
                                    para ver sus equipos, los de sus bahías y
                                    sus certificados e informes.
                                </DialogDescription>
                            </DialogHeader>

                            <AccesoPortalCampos
                                cliente={cliente}
                                errors={errors}
                            />

                            <DialogFooter className="gap-2">
                                <DialogClose asChild>
                                    <Button type="button" variant="secondary">
                                        Cancelar
                                    </Button>
                                </DialogClose>
                                <Button
                                    type="submit"
                                    loading={processing}
                                    data-test="portal-guardar"
                                >
                                    Guardar
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </Form>
            </DialogContent>
        </Dialog>
    );
}

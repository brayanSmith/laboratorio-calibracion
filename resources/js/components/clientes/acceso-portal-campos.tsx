import { Dices } from 'lucide-react';
import { useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { formatearFecha } from '@/lib/fechas';
import { cn } from '@/lib/utils';
import type { Cliente } from '@/types';

type Props = {
    /** El cliente que se edita; sin él, se está creando. */
    cliente?: Cliente | null;
    errors: Partial<Record<string, string>>;
    /**
     * Si con el acceso apagado se esconden el usuario y la contraseña (en los formularios
     * de crear y editar cliente, para no recargarlos).
     */
    compacto?: boolean;
};

/** Contraseña al azar fácil de dictar: sin caracteres que se confunden (0/O, 1/l). */
export function generarContrasena(): string {
    const caracteres =
        'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

    return Array.from(crypto.getRandomValues(new Uint8Array(10)))
        .map((valor) => caracteres[valor % caracteres.length])
        .join('');
}

/**
 * Los campos del acceso del cliente al portal: si está habilitado, su usuario y una
 * contraseña nueva (escrita o generada), que se le puede enviar a su correo. Los usan el
 * modal "Acceso al portal" y los formularios de crear y editar cliente.
 */
export default function AccesoPortalCampos({
    cliente,
    errors,
    compacto = false,
}: Props) {
    const [activo, setActivo] = useState(cliente?.portal.activo ?? false);
    const [contrasena, setContrasena] = useState('');
    const [enviarCorreo, setEnviarCorreo] = useState(false);
    const tieneContrasena = cliente?.portal.tiene_contrasena ?? false;
    const mostrarCampos = activo || !compacto;

    const cambiarActivo = (habilitado: boolean) => {
        setActivo(habilitado);

        // Al habilitar a quien no tiene contraseña, se le propone una y se marca el correo.
        if (habilitado && !tieneContrasena && contrasena === '') {
            setContrasena(generarContrasena());
            setEnviarCorreo(true);
        }
    };

    return (
        <div className="space-y-4" data-test="acceso-portal-campos">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
                <div>
                    <Label htmlFor="portal_activo">
                        Acceso al portal de clientes
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        {cliente?.portal.ultimo_acceso
                            ? `Último acceso: ${formatearFecha(cliente.portal.ultimo_acceso.slice(0, 10))}`
                            : 'Podrá ver sus equipos, los de sus bahías y sus certificados.'}
                    </p>
                </div>
                <Switch
                    id="portal_activo"
                    checked={activo}
                    onCheckedChange={cambiarActivo}
                    data-test="portal-activo"
                />
                <input
                    type="hidden"
                    name="portal_activo"
                    value={activo ? '1' : '0'}
                />
            </div>

            {/* Escondidos (no quitados): así se envían igual y conservan lo escrito. */}
            <div className={cn('space-y-4', !mostrarCampos && 'hidden')}>
                <div className="grid gap-2">
                    <Label htmlFor="portal_usuario">Usuario del portal</Label>
                    <Input
                        id="portal_usuario"
                        name="portal_usuario"
                        defaultValue={cliente?.portal.usuario ?? ''}
                        autoCapitalize="none"
                        placeholder="Si lo dejas vacío, se usa su correo"
                        data-test="portal-usuario"
                    />
                    <p className="text-xs text-muted-foreground">
                        Letras, números y . _ - @, sin espacios. Debe ser único.
                    </p>
                    <InputError message={errors.portal_usuario} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="contrasena">
                        {tieneContrasena
                            ? 'Nueva contraseña del portal'
                            : 'Contraseña del portal'}
                    </Label>
                    <div className="flex gap-2">
                        <Input
                            id="contrasena"
                            name="contrasena"
                            value={contrasena}
                            onChange={(evento) =>
                                setContrasena(evento.target.value)
                            }
                            autoComplete="new-password"
                            placeholder={
                                tieneContrasena
                                    ? 'Déjala vacía para no cambiarla'
                                    : 'Mínimo 8 caracteres'
                            }
                            className="font-mono"
                            data-test="portal-contrasena"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                setContrasena(generarContrasena());
                                setEnviarCorreo(true);
                            }}
                            data-test="portal-generar-contrasena"
                        >
                            <Dices className="size-4" />
                            Generar
                        </Button>
                    </div>
                    <InputError message={errors.contrasena} />
                </div>

                <div className="flex items-start gap-2">
                    <Checkbox
                        id="enviar_correo"
                        checked={enviarCorreo}
                        onCheckedChange={(marcado) =>
                            setEnviarCorreo(marcado === true)
                        }
                        disabled={contrasena === ''}
                        data-test="portal-enviar-correo"
                    />
                    <Label
                        htmlFor="enviar_correo"
                        className="leading-snug font-normal"
                    >
                        Enviarle el usuario y la contraseña a{' '}
                        {cliente ? (
                            <span className="font-medium">{cliente.email}</span>
                        ) : (
                            'su correo'
                        )}
                    </Label>
                    <input
                        type="hidden"
                        name="enviar_correo"
                        value={enviarCorreo && contrasena !== '' ? '1' : '0'}
                    />
                </div>
            </div>
        </div>
    );
}

import { X } from 'lucide-react';
import { useRef } from 'react';
import { certificado } from '@/actions/App/Modules/Calibraciones/Http/Controllers/CalibracionController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import VistaPreviaPdf from '@/components/vista-previa-pdf';
import type { Calibracion } from '@/types';

export type CertificadoAdjunto = {
    /** Si la calibración usa un certificado adjunto en vez de generarlo con el formulario. */
    activo: boolean;
    /** PDF recién elegido (aún sin subir); null si se conserva el que ya estaba adjunto. */
    archivo: File | null;
};

type Props = {
    calibracion: Calibracion;
    valor: CertificadoAdjunto;
    onChange: (valor: CertificadoAdjunto) => void;
    error?: string;
};

/**
 * Certificado emitido por un banco externo: al adjuntar su PDF ya no se llena la medición
 * (se ocultan esos campos) y la calibración solo se finaliza, indicando el resultado a mano
 * (ver FinalizarCalibracionModal). El PDF se sube junto con "Finalizar".
 */
export default function CertificadoAdjuntoField({
    calibracion,
    valor,
    onChange,
    error,
}: Props) {
    const campoArchivo = useRef<HTMLInputElement>(null);
    // El certificado adjunto que ya tiene guardado, para verlo mientras no se elija otro.
    const urlActual =
        calibracion.certificado_externo &&
        calibracion.estado_calibracion === 'FINALIZADO'
            ? certificado.url(calibracion.id)
            : null;

    const quitar = () => {
        if (campoArchivo.current) {
            campoArchivo.current.value = '';
        }

        onChange({ activo: false, archivo: null });
    };

    return (
        <div
            className="space-y-3 rounded-md border p-3 sm:col-span-2"
            data-test="certificado-adjunto-field"
        >
            <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                    <Label htmlFor="certificado_adjunto">
                        Certificado de banco externo (opcional)
                    </Label>
                    <p className="text-xs text-muted-foreground">
                        Si el certificado lo emitió un banco, adjunta su PDF: ya
                        no hace falta registrar la medición, solo finalizar la
                        calibración.
                    </p>
                </div>
                {valor.activo ? (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={quitar}
                        data-test="quitar-certificado-adjunto"
                    >
                        <X />
                        Quitar certificado
                    </Button>
                ) : null}
            </div>

            {valor.activo ? (
                <input type="hidden" name="con_certificado_adjunto" value="1" />
            ) : null}

            <Input
                ref={campoArchivo}
                id="certificado_adjunto"
                name="certificado_adjunto"
                type="file"
                accept="application/pdf"
                onChange={(evento) => {
                    const archivo = evento.target.files?.[0] ?? null;

                    if (archivo) {
                        onChange({ activo: true, archivo });
                    } else if (!urlActual) {
                        onChange({ activo: false, archivo: null });
                    }
                }}
                data-test="certificado-adjunto-input"
            />
            <InputError message={error} />

            {valor.activo ? (
                <VistaPreviaPdf
                    archivo={valor.archivo}
                    urlActual={urlActual}
                    className="h-96"
                />
            ) : null}
        </div>
    );
}

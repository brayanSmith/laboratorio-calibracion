import { Eye, FileBadge } from "lucide-react";
import { useState } from "react";
import Combobox from "@/components/combobox";
import InputError from "@/components/input-error";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import VistaPreviaPdf from "@/components/vista-previa-pdf";
import type { Equipo, EquipoOption } from "@/types";

type Props = {
    equipo?: Equipo;
    empresasTerceras: EquipoOption[];
    errors: Partial<Record<string, string>>;
};

/**
 * Notas y patrón de referencia del equipo. Al marcarlo como patrón, deja subir su
 * certificado inicial (PDF, N°, fecha y laboratorio tercero), solo si el equipo aún no
 * tiene servicios registrados. The caller is responsible for its own heading; move this
 * component around freely to reposition the section.
 */
export default function EquipoInformacionAdicionalFields({
    equipo,
    empresasTerceras,
    errors,
}: Props) {
    const [esPatron, setEsPatron] = useState(
        equipo?.patron_referencia ?? false,
    );
    const [empresaTerceroId, setEmpresaTerceroId] = useState("");
    const [verCertificado, setVerCertificado] = useState(false);
    // Un equipo nuevo no tiene servicios; uno existente trae si aún puede recibirlo.
    const puedeSubirPatronInicial =
        equipo === undefined || (equipo.puede_subir_patron_inicial ?? false);

    return (
        <div className="grid gap-6 sm:grid-cols-2">
            <div className="grid gap-2 sm:col-span-2">
                <Label htmlFor="notas">Notas</Label>
                <Textarea
                    id="notas"
                    name="notas"
                    defaultValue={equipo?.notas ?? ""}
                    rows={3}
                />
                <InputError message={errors.notas} />
            </div>

            <div className="flex items-center gap-3">
                <Checkbox
                    id="patron_referencia"
                    name="patron_referencia"
                    checked={esPatron}
                    onCheckedChange={(checked) => setEsPatron(checked === true)}
                />
                <Label htmlFor="patron_referencia">Patrón de referencia</Label>
            </div>

            {esPatron && puedeSubirPatronInicial ? (
                <div
                    className="grid gap-4 rounded-lg border border-dashed p-4 sm:col-span-2 sm:grid-cols-2"
                    data-test="equipo-patron-inicial"
                >
                    <div className="space-y-1 sm:col-span-2">
                        <p className="flex items-center gap-2 text-sm font-medium">
                            <FileBadge className="h-4 w-4" />
                            Subir patrón inicial
                        </p>
                        <p className="text-xs text-muted-foreground">
                            Opcional: el certificado con el que llega el equipo,
                            mientras aún no tenga mantenimientos ni
                            calibraciones registrados. Si subes el PDF, completa
                            los demás datos.
                        </p>
                    </div>

                    <div className="grid gap-2 sm:col-span-2">
                        <Label htmlFor="patron_inicial_pdf">
                            Certificado (PDF)
                        </Label>
                        <Input
                            id="patron_inicial_pdf"
                            name="patron_inicial[pdf]"
                            type="file"
                            accept=".pdf"
                        />
                        <InputError message={errors["patron_inicial.pdf"]} />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="patron_inicial_numero_certificado">
                            Número del certificado
                        </Label>
                        <Input
                            id="patron_inicial_numero_certificado"
                            name="patron_inicial[numero_certificado]"
                            maxLength={100}
                        />
                        <InputError
                            message={
                                errors["patron_inicial.numero_certificado"]
                            }
                        />
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="patron_inicial_fecha_servicio">
                            Fecha del servicio
                        </Label>
                        <Input
                            id="patron_inicial_fecha_servicio"
                            name="patron_inicial[fecha_servicio]"
                            type="date"
                            max={new Date().toLocaleDateString("en-CA")}
                        />
                        <InputError
                            message={errors["patron_inicial.fecha_servicio"]}
                        />
                    </div>

                    <div className="grid gap-2 sm:col-span-2">
                        <Label htmlFor="patron_inicial_empresa_tercero_id">
                            Laboratorio tercero
                        </Label>
                        <Combobox
                            id="patron_inicial_empresa_tercero_id"
                            name="patron_inicial[empresa_tercero_id]"
                            value={empresaTerceroId}
                            onValueChange={setEmpresaTerceroId}
                            options={empresasTerceras.map((empresa) => ({
                                id: empresa.id,
                                label: empresa.nombre,
                            }))}
                            placeholder="Selecciona un laboratorio"
                            searchPlaceholder="Buscar laboratorio..."
                            emptyMessage="No hay empresas terceras registradas."
                        />
                        <InputError
                            message={
                                errors["patron_inicial.empresa_tercero_id"]
                            }
                        />
                    </div>
                </div>
            ) : null}

            {esPatron && !puedeSubirPatronInicial ? (
                <div
                    className="flex items-start gap-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 sm:col-span-2 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200"
                    data-test="equipo-patron-inicial-no-disponible"
                >
                    <FileBadge className="mt-0.5 h-4 w-4 shrink-0" />
                    <div className="min-w-0 flex-1 space-y-2">
                        <p>
                            El certificado inicial solo se puede subir a un
                            equipo sin mantenimientos, calibraciones ni
                            históricos registrados, y una sola vez. Este equipo
                            ya tiene alguno de ellos: su certificado vigente es
                            el de su último servicio.
                        </p>
                        {equipo?.certificado_vigente ? (
                            <Dialog
                                open={verCertificado}
                                onOpenChange={setVerCertificado}
                            >
                                <DialogTrigger asChild>
                                    <Button
                                        type="button"
                                        size="sm"
                                        className="bg-amber-600 text-white hover:bg-amber-700"
                                        data-test="equipo-ver-certificado-vigente"
                                    >
                                        <Eye />
                                        Ver último certificado (
                                        {equipo.certificado_vigente.numero})
                                    </Button>
                                </DialogTrigger>
                                <DialogContent
                                    className="max-h-[90vh] sm:max-w-4xl"
                                    data-test="equipo-certificado-vigente-modal"
                                >
                                    <DialogHeader>
                                        <DialogTitle>
                                            Certificado{" "}
                                            {equipo.certificado_vigente.numero}
                                        </DialogTitle>
                                        <DialogDescription>
                                            Último certificado de calibración de{" "}
                                            {equipo.codigo} · {equipo.modelo}
                                        </DialogDescription>
                                    </DialogHeader>
                                    <VistaPreviaPdf
                                        archivo={null}
                                        urlActual={
                                            equipo.certificado_vigente.url
                                        }
                                        className="h-[70vh]"
                                    />
                                    <DialogFooter>
                                        <DialogClose asChild>
                                            <Button
                                                type="button"
                                                variant="secondary"
                                            >
                                                Cerrar
                                            </Button>
                                        </DialogClose>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        ) : (
                            <p className="font-medium">
                                Aún no tiene un certificado de calibración para
                                ver.
                            </p>
                        )}
                    </div>
                </div>
            ) : null}
        </div>
    );
}

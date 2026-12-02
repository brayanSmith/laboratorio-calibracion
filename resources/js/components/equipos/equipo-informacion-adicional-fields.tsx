import { FileBadge } from "lucide-react";
import { useState } from "react";
import Combobox from "@/components/combobox";
import InputError from "@/components/input-error";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
        </div>
    );
}

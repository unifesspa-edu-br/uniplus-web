export function mesmoMotivoETexto(
  motivo: string | null | undefined,
  texto: string | null | undefined,
  outroMotivo: string | null | undefined,
  outroTexto: string | null | undefined,
): boolean {
  return motivo === outroMotivo && (texto ?? '') === (outroTexto ?? '');
}

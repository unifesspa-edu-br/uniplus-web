export interface AvisoAoLeitorDeTela {
  readonly texto: string;
  readonly ocorrencia: number;
}

export function proximoAviso(texto: string, anterior?: AvisoAoLeitorDeTela): AvisoAoLeitorDeTela {
  return { texto, ocorrencia: (anterior?.ocorrencia ?? 0) + (texto === '' ? 0 : 1) };
}

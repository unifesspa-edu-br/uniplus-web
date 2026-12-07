import { StatusArquivoEnviadoCodigo, type AnexoDoEditalDto } from '@uniplus/shared-data/selecao';

export function anexoDoServidor(
  documentoId: string,
  nomeArquivo: string,
  ordem: number,
): AnexoDoEditalDto {
  return {
    documentoId,
    nome: nomeArquivo.replace(/\.[^.]+$/, ''),
    nomeArquivo,
    ordem,
    formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
    situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
  };
}

import type { ResultadoDaInscricaoDto } from '@uniplus/shared-data/selecao';
import type {
  DocumentosDaPublicacao,
  PublicacoesDoCertame,
} from '../../publicacoes/publicacoes.model';

export function documentosDoResultado(
  resultado: ResultadoDaInscricaoDto,
  certame: PublicacoesDoCertame,
): DocumentosDaPublicacao | null {
  return (
    certame.publicacoes.find((publicacao) => publicacao.id === resultado.publicacao.atoId)
      ?.documentos ?? null
  );
}

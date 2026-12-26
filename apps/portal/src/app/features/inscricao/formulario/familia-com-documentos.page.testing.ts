import {
  type FormularioApresentadoDoProcessoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';

import { arquivoNaSituacao, documentoPedido } from '../convocacao/documentos-da-convocacao.testing';

/** Pessoas fictícias da composição familiar, cada uma com os documentos que já anexou. */
export const MARINA = {
  id: 'marina',
  respostas: { NOME_MEMBRO_FAMILIA: 'Marina Exemplo', RENDA: 100 },
};
export const CAIO = { id: 'caio', respostas: { NOME_MEMBRO_FAMILIA: 'Caio Exemplo', RENDA: 200 } };

/** O formulário de teste com família, em que o campo de nome é o que dá título a cada pessoa. */
export function comNomesDaFamilia(
  formulario: FormularioApresentadoDoProcessoDto,
): FormularioApresentadoDoProcessoDto {
  const texto = JSON.stringify(formulario).replaceAll('OUTRO_CAMPO', 'NOME_MEMBRO_FAMILIA');
  return JSON.parse(texto) as FormularioApresentadoDoProcessoDto;
}

function anexado(nome: string, ocorrenciaId: string, arquivos: number, formulario: string) {
  return documentoPedido(nome, {
    formularioCodigo: formulario,
    grupoCodigo: 'FAMILIA',
    ocorrenciaId,
    situacao: { codigo: SituacaoDoDocumentoCodigo.SATISFEITA, rotulo: 'Atendido' },
    arquivos: Array.from({ length: arquivos }, (_, i) => ({
      ...arquivoNaSituacao(SituacaoDoArquivoDoCandidatoCodigo.VERIFICADO),
      arquivoId: `${nome}-${ocorrenciaId}-${i}`,
      apresentacaoId: `${nome}-${ocorrenciaId}`,
    })),
  });
}

/** Marina com dois documentos, um deles com frente e verso, e Caio com um. */
export function documentosDaFamilia(formulario: string) {
  return [
    anexado('Identidade', MARINA.id, 2, formulario),
    anexado('Renda', MARINA.id, 1, formulario),
    anexado('Renda', CAIO.id, 1, formulario),
  ];
}

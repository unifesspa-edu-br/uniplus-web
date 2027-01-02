import { SituacaoDoDocumentoDoResultadoCodigo } from '@uniplus/shared-data/selecao';

import type {
  TextosDoDocumentoGerado,
  TextosDosArquivos,
} from '../../processo-seletivo/publicacoes/documento-gerado/textos-do-documento-gerado';

const EM_ANDAMENTO = 'O fechamento da lista está em andamento.';

export const TEXTOS_DA_LISTA: TextosDoDocumentoGerado = {
  titulo: 'Lista da chamada',
  gerar: 'Fechar a lista',
  gerarDeNovo: 'Fechar a lista de novo',
  pedindo: EM_ANDAMENTO,
  situacao: ({ situacao }) =>
    situacao.codigo === SituacaoDoDocumentoDoResultadoCodigo.EM_GERACAO
      ? EM_ANDAMENTO
      : `Situação da lista: ${situacao.rotulo}.`,
  nenhum: 'A lista ainda não foi fechada.',
  consultando: 'Consultando a lista…',
  desatualizado:
    'Houve mudança nas avaliações depois do fechamento. Feche a lista de novo e colha novas assinaturas.',
  substituido: 'Há uma lista mais recente. Use Conferir de novo para vê-la.',
  falhaDaConsulta: 'Não foi possível consultar a lista',
  recusa: 'Não foi possível fechar a lista',
};

export const TEXTOS_DOS_ARQUIVOS_DA_LISTA: TextosDosArquivos = {
  semAcesso: 'A sua conta não pode abrir os arquivos desta lista.',
  depoisDeEnviar: '',
};

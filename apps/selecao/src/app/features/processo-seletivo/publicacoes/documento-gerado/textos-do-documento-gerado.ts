import type { DocumentoDoResultadoDto } from '@uniplus/shared-data/selecao';

/** O que muda de nome conforme o que se gera: o documento do item ou a lista da chamada. */
export interface TextosDoDocumentoGerado {
  readonly titulo: string;
  readonly gerar: string;
  readonly gerarDeNovo: string;
  readonly pedindo: string;
  readonly situacao: (documento: DocumentoDoResultadoDto) => string;
  readonly nenhum: string;
  readonly consultando: string;
  readonly desatualizado: string;
  readonly substituido: string;
  readonly falhaDaConsulta: string;
  readonly recusa: string;
}

export const TEXTOS_DO_DOCUMENTO: TextosDoDocumentoGerado = {
  titulo: 'Documento do resultado',
  gerar: 'Gerar documento',
  gerarDeNovo: 'Gerar de novo',
  pedindo: 'Pedindo a geração do documento…',
  situacao: ({ situacao }) => `Documento: ${situacao.rotulo}.`,
  nenhum: 'Nenhum documento foi gerado.',
  consultando: 'Consultando o documento…',
  desatualizado: 'Os dados mudaram depois que o documento foi gerado',
  substituido: 'Há um documento mais recente. Use Conferir de novo para vê-lo.',
  falhaDaConsulta: 'Não foi possível consultar o documento',
  recusa: 'Não foi possível gerar o documento',
};

/** O que muda nos arquivos conforme o que se assina. */
export interface TextosDosArquivos {
  readonly semAcesso: string;
  /** O que vem depois de enviar os assinados; vazio quando a tela ainda não oferece o passo. */
  readonly depoisDeEnviar: string;
}

export const TEXTOS_DOS_ARQUIVOS: TextosDosArquivos = {
  semAcesso:
    'Você não tem acesso ao conteúdo desta lista. Para abrir os arquivos, é preciso ter permissão para consultar dados identificadores e dados sensíveis na unidade responsável pela fase e ter aceitado o Termo de Confidencialidade.',
  depoisDeEnviar:
    'Quando todos estiverem recebidos, volte às publicações e clique em Publicar, no item do resultado.',
};

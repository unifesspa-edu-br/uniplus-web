import type { PublicacoesDoCertame } from './publicacoes.model';

export const editalPdf = {
  nome: 'edital-medicina-2027.pdf',
  formato: 'PDF',
  tamanho: '1,2 MB',
  url: 'https://acervo.example/editais/2026/retificacao.pdf',
};
export const anexoDocx = {
  nome: 'cronograma.docx',
  formato: 'DOCX',
  tamanho: '84 KB',
  url: 'https://acervo.example/editais/2026/cronograma.docx',
};
export const anexoOdt = {
  nome: 'quadro-de-vagas.odt',
  formato: 'ODT',
  tamanho: '2,5 MB',
  url: 'https://acervo.example/editais/2026/quadro-de-vagas.odt',
};

export const medicina: PublicacoesDoCertame = {
  documentoEditalUrl: 'https://acervo.example/editais/2026/retificacao.pdf',
  publicacoes: [
    {
      id: 'ato-2',
      data: '2026-10-20',
      titulo: 'Retificação nº YY/2026',
      tipo: 'Retificação',
      descricao: 'Corrige o cronograma.',
      documentos: { principal: editalPdf, anexos: [anexoDocx, anexoOdt] },
    },
    {
      id: 'ato-1',
      data: '2026-10-11',
      titulo: 'Edital de abertura nº XX/2026',
      tipo: 'Edital de abertura',
      documentos: { anexos: [] },
    },
  ],
};

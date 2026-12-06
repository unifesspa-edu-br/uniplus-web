import { textoDoDownload } from './texto-do-download';

it('identifica o nome, formato e tamanho do arquivo no link', () => {
  expect(
    textoDoDownload('Declaração', {
      formato: 'PDF',
      tamanhoEmBytes: 122880,
      endereco: 'https://acervo.exemplo/a.pdf',
    }),
  ).toBe('Baixar Declaração (PDF, 120 KB)');
});

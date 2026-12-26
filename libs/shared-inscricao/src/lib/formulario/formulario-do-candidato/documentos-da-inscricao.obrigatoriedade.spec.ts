import { signal } from '@angular/core';
import {
  configurarOBloco,
  documento,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import type { AlteracoesDosArquivos, EnvioDeDocumentos } from './envio-de-documentos';

const envio: EnvioDeDocumentos = {
  arquivos: signal([]),
  nomesEscolhidos: signal<ReadonlyMap<string, string>>(new Map()),
  alteracoes: signal<AlteracoesDosArquivos>(new Map()),
  mudancas: signal(0),
  ocupado: signal(false),
  oQueSeEnvia: 'a inscrição' as const,
  enviar: vi.fn(),
  remover: vi.fn(),
  baixar: vi.fn(),
};

beforeEach(configurarOBloco);

it('leva a obrigatoriedade da avaliação até o nome acessível do envio', () => {
  const avaliacao = naTela(
    nestaFase(documento('Obrigatório'), documento('Facultativo', { obrigatorio: false })),
  );
  const fixture = montarOBloco(entradasDoBloco(avaliacao, envio, null));
  const botoes = [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll('.uni-uploader__drop'),
  ];
  expect(botoes).toHaveLength(2);
  expect(botoes[0].textContent).toContain('(obrigatório)');
  expect(botoes[1].textContent).not.toContain('(obrigatório)');
});

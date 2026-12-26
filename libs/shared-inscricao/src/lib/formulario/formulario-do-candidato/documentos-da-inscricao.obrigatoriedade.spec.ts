import { signal } from '@angular/core';
import {
  bloco,
  configurarOBloco,
  documento,
  entradasDoBloco,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import { ou } from './documentos-avaliados.testing';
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

/** As etiquetas de obrigatoriedade; a da situação é outra informação. */
const etiquetas = (elementos: Iterable<Element>): string[][] =>
  [...elementos].map((elemento) =>
    [...elemento.querySelectorAll(':scope > ui-tag:not(.lista-de-documentos__situacao)')].map(
      (tag) => tag.textContent?.trim() ?? '',
    ),
  );

it('na escolha, só o título é obrigatório, e cada cartão diz que é uma das opções', () => {
  const identidade = { grupos: [ou('identidade')] };
  const avaliacao = naTela(
    nestaFase(documento('Histórico'), documento('RG', identidade), documento('CNH', identidade)),
  );
  const fixture = montarOBloco(entradasDoBloco(avaliacao, envio, null));
  const tela = bloco(fixture.nativeElement as HTMLElement);

  const lista = tela.querySelector('ul[aria-labelledby]') as HTMLElement;
  const titulo = tela.querySelector(`[id="${lista.getAttribute('aria-labelledby')}"]`) as Element;
  expect(etiquetas([titulo])).toEqual([['Obrigatório']]);
  expect(etiquetas(tela.querySelectorAll('.lista-de-documentos__cabeca'))).toEqual([
    ['Obrigatório'],
    ['Uma das opções'],
    ['Uma das opções'],
  ]);
  const botoes = [...tela.querySelectorAll('.uni-uploader__drop')];
  expect(botoes.map((b) => b.textContent?.includes('(obrigatório)'))).toEqual([true, false, false]);
});

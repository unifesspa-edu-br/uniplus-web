import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const TITULO = 'Há documento que esta página não mostra.';
const SITUACAO = 'O prazo de envio está aberto.';

let pagina: PaginaComDocumentos;

describe('o anúncio do documento de pessoa que o formulário não tem', () => {
  beforeEach(async () => {
    pagina = await PaginaComDocumentos.abrir();
  });
  afterEach(() => pagina.encerrar());

  it('é feito quando a lista nova traz o documento, sem repetir a situação do prazo', async () => {
    expect(pagina.anuncios()).toContain(SITUACAO);

    await receberPrevia('Escola Nova', RENDA);

    expect(semEspacos(anuncioNaRegiao())).toBe(
      `${TITULO} O processo seletivo pede documento de pessoa da família não identificada: ${RENDA}. ` +
        'Não é possível anexá-lo por aqui. Procure o atendimento do processo seletivo.',
    );
  });

  it('não se repete quando outra lista traz os mesmos documentos', async () => {
    await receberPrevia('Escola Nova', RENDA);
    const primeiro = anuncioNaRegiao();

    await receberPrevia('Outra Escola', RENDA);

    expect(semEspacos(primeiro)).toContain(TITULO);
    expect(anuncioNaRegiao()).toBe(primeiro);
  });

  it('é feito de novo quando muda a lista de documentos do aviso', async () => {
    await receberPrevia('Escola Nova', RENDA);
    await receberPrevia('Outra Escola', RENDA, LAUDO);

    expect(pagina.anuncios()).toContain(`não identificada: ${RENDA}, ${LAUDO}.`);
  });

  it('é feito de novo quando o aviso some da tela e volta com os mesmos documentos', async () => {
    await receberPrevia('Escola Nova', RENDA);
    const primeiro = anuncioNaRegiao();
    await receberPrevia('Outra Escola');
    expect(avisoNaTela()).toBe(false);

    await receberPrevia('Escola Nova', RENDA);

    expect(avisoNaTela()).toBe(true);
    expect(anuncioNaRegiao()).not.toBe(primeiro);
    expect(semEspacos(anuncioNaRegiao())).toBe(semEspacos(primeiro));
  });

  it('não apaga o anúncio do rascunho salvo quando os dois chegam juntos', async () => {
    await pagina.atender(
      pagina.salvar(),
      abertoComDocumentos(2, { documentos: documentosDaFase(deFora(RENDA)) }),
    );

    expect(pagina.anuncios()).toContain(TITULO);
    expect(pagina.anuncios()).toContain('Rascunho salvo.');
  });
});

describe('o anúncio do documento sem pessoa ao abrir o formulário', () => {
  beforeEach(async () => {
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, { documentos: documentosDaFase(deFora(RENDA)) }),
    );
  });
  afterEach(() => pagina.encerrar());

  it('é feito junto com o da situação do prazo', () => {
    expect(pagina.anuncios()).toContain(SITUACAO);
    expect(pagina.anuncios()).toContain(TITULO);
  });

  it('o da situação do prazo não é apagado quando o aviso some da tela', async () => {
    await receberPrevia('Escola Nova');

    expect(avisoNaTela()).toBe(false);
    expect(semEspacos(anuncioNaRegiao())).toContain(SITUACAO);
  });
});

function deFora(nome: string) {
  return documentoPedido(nome, { ocorrenciaId: `pessoa-de-fora-${nome}` });
}

async function receberPrevia(escola: string, ...nomes: readonly string[]): Promise<void> {
  pagina.digitar('ESCOLA', escola);
  await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase(...nomes.map(deFora)));
}

/** Cada anúncio cria um parágrafo novo na região da página: o mesmo parágrafo é o mesmo anúncio. */
function anuncioNaRegiao(): Element | null {
  return pagina.tela.querySelector('ui-regiao-de-aviso')?.firstElementChild ?? null;
}

function avisoNaTela(): boolean {
  return [...pagina.tela.querySelectorAll('ui-alert')].some((alerta) =>
    semEspacos(alerta).includes('Há documento que esta página não mostra'),
  );
}

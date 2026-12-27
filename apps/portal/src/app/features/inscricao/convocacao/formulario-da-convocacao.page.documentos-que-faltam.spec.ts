import { afterEach, describe, expect, it } from 'vitest';
import type { FormularioDaConvocacaoResumoDto } from '@uniplus/shared-data/selecao';

import { ABERTO, comEnvio } from './convocacao.testing';
import {
  abertoComDocumentos,
  ATENDIDO,
  documentoPedido,
  documentosDaFase,
  LAUDO,
  PaginaComDocumentos,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

describe('documento obrigatório que falta na convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const passoDosDocumentos = (): HTMLElement | null | undefined =>
    [...pagina.tela.querySelectorAll('li.ui-steps__item')]
      .find((li) => semEspacos(li).includes('Documentos'))
      ?.closest('li');

  it('mostra o facultativo sem arquivo como não enviado e permite enviá-lo', async () => {
    const documentos = documentosDaFase(documentoPedido(LAUDO, { obrigatorio: false }));
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos }));
    await pagina.irAosDocumentos();

    const cartao = pagina.documento(LAUDO)?.closest('li');
    expect(semEspacos(cartao?.querySelector('.lista-de-documentos__situacao'))).toBe('Não enviado');
    expect(
      pagina.documento(LAUDO)?.querySelector<HTMLInputElement>('input[type="file"]')?.disabled,
    ).toBe(false);
    expect(pagina.alerta('Falta enviar 1 documento')).toBeUndefined();
  });

  it('a seção não se conclui, o avanço para no cartão e o envio não aparece', async () => {
    pagina = await PaginaComDocumentos.abrir();
    await pagina.irAosDocumentos();

    pagina.irAoPasso('Revisão');
    await pagina.assentar();

    expect(document.activeElement?.tagName).toBe('H4');
    expect(semEspacos(document.activeElement)).toBe(LAUDO);
    expect(pagina.alerta('Falta enviar 1 documento')).toBeDefined();
    expect(passoDosDocumentos()?.classList).not.toContain('is-done');
    expect(pagina.botao('Enviar formulário')).toBeUndefined();
    expect(pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled')).toBeNull();
  });

  it('o item da lista do que falta leva ao cartão do documento', async () => {
    pagina = await PaginaComDocumentos.abrir();
    await pagina.irAosDocumentos();
    pagina.irAoPasso('Revisão');
    await pagina.assentar();
    (document.activeElement as HTMLElement).blur();

    pagina.tela.querySelector<HTMLButtonElement>('.alert li button')?.click();
    await pagina.assentar();

    expect(document.activeElement?.tagName).toBe('H4');
    expect(semEspacos(document.activeElement)).toBe(LAUDO);
  });

  it('com o documento atendido, a seção se conclui e o formulário é enviado', async () => {
    const documentos = documentosDaFase(documentoPedido(LAUDO, ATENDIDO));
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos }));

    const pedido = pagina.enviar();

    expect(passoDosDocumentos()?.classList).toContain('is-done');
    await pagina.atender(pedido, {}, { status: 422, statusText: 'Recusado' });
  });
});

const ENVIADO: FormularioDaConvocacaoResumoDto = { ...comEnvio(ABERTO), aceitaEnvio: true };
const SO_A_ESCOLA = { nome: 'Escola', dado: { codigo: 'ESCOLA' } };
const SO_O_LAUDO = { nome: LAUDO, documento: { exigenciaId: `exigencia-${LAUDO}` } };

describe('documento que falta no formulário já enviado, aberto só em parte', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const avancarDosDocumentos = async (resumo: FormularioDaConvocacaoResumoDto): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { resumo }));
    await pagina.irAosDocumentos();
    pagina.clicar('Avançar para Endereço');
    await pagina.assentar();
  };
  const secaoDaTela = (): string =>
    [...pagina.tela.querySelectorAll('h1, h2, h3')]
      .map((titulo) => semEspacos(titulo))
      .find((titulo) => titulo.includes(', seção ')) ?? '';

  it.each([
    ['só com uma resposta liberada', { ...ENVIADO, itensLiberados: [SO_A_ESCOLA] }],
    ['com o envio não aceito', { ...ENVIADO, aceitaEnvio: false }],
  ])('%s, o documento que não se pode anexar não segura a seção', async (_, resumo) => {
    await avancarDosDocumentos(resumo);

    expect(secaoDaTela()).toContain('Endereço');
    expect(pagina.alerta('Falta enviar 1 documento')).toBeUndefined();
  });

  it('com o documento liberado, ele segue obrigatório', async () => {
    await avancarDosDocumentos({ ...ENVIADO, itensLiberados: [SO_O_LAUDO] });

    expect(secaoDaTela()).toContain('Documentos');
    expect(pagina.alerta('Falta enviar 1 documento')).toBeDefined();
  });
});

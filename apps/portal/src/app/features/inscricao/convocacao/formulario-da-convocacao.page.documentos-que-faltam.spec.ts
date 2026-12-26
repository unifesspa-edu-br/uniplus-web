import { afterEach, describe, expect, it } from 'vitest';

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

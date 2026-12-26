import { afterEach, describe, expect, it } from 'vitest';

import { CAIO, comNomesDaFamilia, MARINA } from '../formulario/familia-com-documentos.page.testing';
import {
  abertoComDocumentos,
  ATENDIDO,
  COM_DOCUMENTOS,
  documentoPedido,
  documentosDaFase,
  LAUDO,
  PaginaComDocumentos,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const daPessoa = (nome: string, ocorrenciaId: string, ajustes = {}) =>
  documentoPedido(nome, { grupoCodigo: 'FAMILIA', ocorrenciaId, ...ajustes });

const DA_FAMILIA = abertoComDocumentos(1, {
  formulario: comNomesDaFamilia(COM_DOCUMENTOS),
  grupos: { FAMILIA: [MARINA, CAIO] },
  documentos: documentosDaFase(
    documentoPedido(LAUDO),
    daPessoa('Identidade', MARINA.id, ATENDIDO),
    daPessoa('Renda', MARINA.id),
    daPessoa('Renda', CAIO.id),
  ),
});

describe('documentos agrupados por pessoa no formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const grupos = (): HTMLButtonElement[] => [
    ...pagina.tela.querySelectorAll<HTMLButtonElement>('ui-recolhivel button.recolhivel__alternar'),
  ];
  const abertos = (): (string | null)[] => grupos().map((g) => g.getAttribute('aria-expanded'));

  it('junta os documentos de cada pessoa e deixa fora o que não é de ninguém', async () => {
    pagina = await PaginaComDocumentos.abrir(DA_FAMILIA);
    await pagina.irAosDocumentos();

    expect(grupos().map(semEspacos)).toEqual([
      'Marina Exemplo: falta 1 de 2',
      'Caio Exemplo: falta 1 de 1',
    ]);
    expect(abertos()).toEqual(['false', 'false']);
    const semPessoa = [...pagina.tela.querySelectorAll('insc-documentos-da-inscricao h4')].filter(
      (nome) => !nome.closest('ui-recolhivel'),
    );
    expect(semPessoa.map(semEspacos)).toEqual([LAUDO]);
  });

  it('o item da lista do que falta abre o grupo e leva o foco ao documento', async () => {
    pagina = await PaginaComDocumentos.abrir(DA_FAMILIA);
    await pagina.irAosDocumentos();
    pagina.irAoPasso('Revisão');
    await pagina.assentar();
    const doCaio = [...pagina.tela.querySelectorAll<HTMLButtonElement>('.alert li button')].find(
      (item) => semEspacos(item) === 'Renda — Caio Exemplo',
    );

    doCaio?.click();
    await pagina.assentar();

    expect(abertos()).toEqual(['false', 'true']);
    expect(semEspacos(document.activeElement)).toBe('Renda — Caio Exemplo');
  });
});

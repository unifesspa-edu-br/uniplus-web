import { afterEach, describe, expect, it } from 'vitest';
import { SituacaoDoArquivoDoCandidatoCodigo } from '@uniplus/shared-data/selecao';

import { CAIO, comNomesDaFamilia, MARINA } from '../formulario/familia-com-documentos.page.testing';
import {
  abertoComDocumentos,
  arquivoNaSituacao,
  ATENDIDO,
  COM_DOCUMENTOS,
  documentoPedido,
  documentosDaFase,
  PaginaComDocumentos,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const { EM_VERIFICACAO, VERIFICADO } = SituacaoDoArquivoDoCandidatoCodigo;

const daMarina = (nome: string, exigenciaId: string, ajustes = {}) =>
  documentoPedido(nome, {
    exigenciaId,
    tipoDocumentoCodigo: nome,
    grupoCodigo: 'FAMILIA',
    ocorrenciaId: MARINA.id,
    ...ajustes,
  });
const pensao = (exigenciaId: string, ajustes = {}) => daMarina('Pensão', exigenciaId, ajustes);
const ANEXADA = documentosDaFase(
  pensao('pensao-obrigatoria', { arquivos: [arquivoNaSituacao(VERIFICADO)], ...ATENDIDO }),
);
const FACULTATIVA = documentosDaFase(pensao('pensao-facultativa', { obrigatorio: false }));

describe('o aviso da mudança nos documentos no formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, {
        formulario: comNomesDaFamilia(COM_DOCUMENTOS),
        grupos: { FAMILIA: [MARINA, CAIO] },
        documentos: ANEXADA,
      }),
    );
  };
  const responder = async (
    escola: string,
    documentos: ReturnType<typeof documentosDaFase>,
  ): Promise<void> => {
    pagina.digitar('ESCOLA', escola);
    await pagina.atender(await pagina.pedidoDaPrevia(), documentos);
  };
  const itens = (): string[] =>
    [...pagina.tela.querySelectorAll('insc-aviso-da-mudanca-na-lista li')].map(semEspacos);

  it('a resposta que torna o documento facultativo mostra o aviso, que leva ao campo', async () => {
    await abrir();

    await responder('Escola Nova', FACULTATIVA);

    expect(itens()).toEqual([
      'Passou a ser facultativo: Pensão — Marina Exemplo. O arquivo anexado antes não vale para ' +
        'este pedido. Se quiser enviá-lo, anexe de novo. Ir ao documento: Pensão — Marina Exemplo',
    ]);
    expect(pagina.anuncios()).toContain('Passou a ser facultativo: Pensão — Marina Exemplo.');

    pagina.clicar('Ir ao documento: Pensão — Marina Exemplo');
    await pagina.assentar();

    expect(document.activeElement?.tagName).toBe('H4');
    expect(semEspacos(document.activeElement)).toBe('Pensão — Marina Exemplo');
  });

  it('a volta à resposta anterior diz que o arquivo foi mantido', async () => {
    await abrir();
    await responder('Escola Nova', FACULTATIVA);

    const arquivos = [arquivoNaSituacao(EM_VERIFICACAO)];
    await responder('Escola Antiga', documentosDaFase(pensao('pensao-obrigatoria', { arquivos })));

    expect(itens()).toEqual([
      'Passou a ser obrigatório: Pensão — Marina Exemplo. O arquivo anexado antes foi mantido.',
    ]);
  });

  it('a resposta que não muda a lista não mostra aviso', async () => {
    await abrir();

    await responder('Escola Nova', ANEXADA);

    expect(itens()).toEqual([]);
  });
});

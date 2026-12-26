import { SituacaoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { recusaDaApi } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const MENSAGEM = 'Não é possível saber se o documento é exigido, porque falta um dado.';
const DO_LAUDO = {
  field: `documentos.exigencia-${LAUDO}`,
  code: 'uniplus.selecao.preenchimento_da_convocacao.exigencia_sem_decisao',
  message: MENSAGEM,
};
const NASCIMENTO = { field: 'DATA_NASCIMENTO', code: 'teste.data', message: 'Data no futuro.' };
const comSituacao = (codigo: SituacaoDoDocumentoCodigo, rotulo: string) =>
  documentosDaFase(documentoPedido(LAUDO, { situacao: { codigo, rotulo } }));
const SEM_DECISAO = comSituacao(SituacaoDoDocumentoCodigo.PODE_SER_EXIGIDO, 'Pode ser exigido');
const NAO_EXIGIDO = comSituacao(SituacaoDoDocumentoCodigo.NAO_EXIGIDO, 'Não exigido');
const PENDENTE = documentosDaFase(documentoPedido(LAUDO));
/** A renda usa o arquivo do laudo, que recebe o envio e ainda não é exigido. */
const comArquivoDoLaudo = (renda: SituacaoDoDocumentoCodigo, rotulo: string) =>
  documentosDaFase(
    ...SEM_DECISAO.fases[0].documentos,
    documentoPedido(RENDA, {
      exigenciaDeEnvioId: `exigencia-${LAUDO}`,
      situacao: { codigo: renda, rotulo },
    }),
  );

describe('a recusa do envio por causa de um documento, na convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const recusar = async (
    documentos: ReturnType<typeof documentosDaFase>,
    ...causas: (typeof NASCIMENTO)[]
  ): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos }));
    const recusa = recusaDaApi(422, 'Falta um dado', { errors: causas });
    await pagina.atender(pagina.enviar(), ...recusa);
  };
  const responder = (): void => {
    pagina.irAoPasso('Dados pessoais');
    pagina.digitar('ESCOLA', 'Escola Nova');
  };
  const reavaliar = async (documentos: ReturnType<typeof documentosDaFase>): Promise<void> => {
    responder();
    await pagina.atender(await pagina.pedidoDaPrevia(), documentos);
  };
  const resultado = (): HTMLElement | null => pagina.resultado('Resultado do envio');
  const resumo = (): readonly string[] =>
    [...(resultado()?.querySelectorAll('ptl-pendencias-da-inscricao li') ?? [])].map(semEspacos);
  const juntoDoDocumento = async (): Promise<readonly string[]> => {
    await pagina.irAosDocumentos();
    const recusas = pagina.tela.querySelectorAll('[data-campo^="documentos."].field__error');
    return [...recusas].map(semEspacos);
  };

  it('do que ainda não é exigido: aparece no resumo e junto dele', async () => {
    await recusar(SEM_DECISAO, DO_LAUDO);

    expect(resumo()).toEqual([`${LAUDO}: ${MENSAGEM}`]);
    expect(document.activeElement).toBe(resultado());
    expect(await juntoDoDocumento()).toEqual([MENSAGEM]);

    pagina.clicar(`${LAUDO}: ${MENSAGEM}`);
    await pagina.assentar();
    expect(semEspacos(document.activeElement)).toBe(MENSAGEM);
  });

  it('do que não está na lista: aparece como mensagem geral, com o texto da API', async () => {
    await recusar(documentosDaFase(), DO_LAUDO);

    expect(resumo()).toEqual([`Resposta recusada: ${MENSAGEM}`]);
    expect(document.activeElement).toBe(resultado());
  });

  it('passa para junto do documento que entra na lista, sem se repetir nem mover o foco', async () => {
    await recusar(documentosDaFase(), DO_LAUDO);
    responder();
    const comFoco = document.activeElement;

    await pagina.atender(await pagina.pedidoDaPrevia(), SEM_DECISAO);

    expect(resumo()).toEqual([`${LAUDO}: ${MENSAGEM}`]);
    expect(document.activeElement).toBe(comFoco);
    expect(await juntoDoDocumento()).toEqual([MENSAGEM]);
  });

  it('sai quando o documento que entrou na lista depois sai dela', async () => {
    const soRenda = documentosDaFase(documentoPedido(RENDA, ATENDIDO));
    await recusar(soRenda, DO_LAUDO);
    await reavaliar(SEM_DECISAO);

    pagina.digitar('ESCOLA', 'Escola Antiga');
    await pagina.atender(await pagina.pedidoDaPrevia(), soRenda);

    expect(resultado()).toBeNull();
  });

  it('fica quando o documento passa a ser exigido e ainda falta o arquivo', async () => {
    await recusar(SEM_DECISAO, DO_LAUDO);

    await reavaliar(PENDENTE);

    expect(resumo()).toEqual([`${LAUDO}: ${MENSAGEM}`]);
  });

  it('sai quando a resposta resolve a causa, e as outras ficam', async () => {
    await recusar(SEM_DECISAO, DO_LAUDO, NASCIMENTO);

    await reavaliar(NAO_EXIGIDO);

    expect(resumo()).toEqual(['Data de nascimento: Data no futuro.']);
    expect(await juntoDoDocumento()).toEqual([]);
  });

  it('que volta porque a resposta foi desfeita não leva o foco outra vez', async () => {
    await recusar(SEM_DECISAO, DO_LAUDO);
    await reavaliar(NAO_EXIGIDO);
    pagina.digitar('ESCOLA', 'Escola Antiga');
    const comFoco = document.activeElement;

    await pagina.atender(await pagina.pedidoDaPrevia(), SEM_DECISAO);

    expect(resumo()).toEqual([`${LAUDO}: ${MENSAGEM}`]);
    expect(document.activeElement).toBe(comFoco);
  });

  it('do documento que recebe o arquivo de outro: vale enquanto o outro não muda', async () => {
    const pendente = comArquivoDoLaudo(SituacaoDoDocumentoCodigo.PENDENTE, 'Pendente');
    await recusar(pendente, DO_LAUDO);
    expect(resumo()).toEqual([`${LAUDO}: ${MENSAGEM}`]);
    expect(await juntoDoDocumento()).toEqual([MENSAGEM]);

    await reavaliar(comArquivoDoLaudo(SituacaoDoDocumentoCodigo.NAO_EXIGIDO, 'Não exigido'));

    expect(resultado()).toBeNull();
  });

  it('resolvida a única causa, não sobra bloco de resultado vazio', async () => {
    await recusar(SEM_DECISAO, DO_LAUDO);

    await reavaliar(NAO_EXIGIDO);

    expect(resultado()).toBeNull();
  });
});

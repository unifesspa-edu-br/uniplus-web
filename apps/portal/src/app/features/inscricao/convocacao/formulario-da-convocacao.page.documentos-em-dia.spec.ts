import { afterEach, describe, expect, it } from 'vitest';
import { esperaDaConsulta } from '@uniplus/shared-core/http';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoArquivoDoCandidatoCodigo,
} from '@uniplus/shared-data/selecao';

import { ESPERA_DA_CONSULTA_MS } from '../formulario/consulta-da-avaliacao';
import { CONVOCACAO, recusaDaApi } from './convocacao.testing';
import {
  abertoComDocumentos,
  arquivoNaSituacao,
  ATENDIDO,
  documentoPedido,
  documentosDaFase,
  LAUDO,
  PaginaComDocumentos,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const { EM_VERIFICACAO, VERIFICADO, RECUSADO } = SituacaoDoArquivoDoCandidatoCodigo;
const FALTA_UM = 'Falta enviar 1 documento';
const AGUARDE = 'Aguarde a verificação dos documentos obrigatórios';
const INDISPONIVEL = recusaDaApi(503, 'O sistema está ocupado.');
const ATE_REPETIR = esperaDaConsulta(0) + ESPERA_DA_CONSULTA_MS;

const comLaudo = (
  situacao?: SituacaoDoArquivoDoCandidatoCodigo,
  mensagem: string | null = null,
): FormularioDaConvocacaoDto['documentos'] =>
  documentosDaFase(
    documentoPedido(LAUDO, {
      arquivos: situacao === undefined ? [] : [arquivoNaSituacao(situacao, mensagem)],
      ...(situacao === VERIFICADO ? ATENDIDO : {}),
    }),
  );

describe('a seção de documentos da convocação acompanha o arquivo', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (documentos: FormularioDaConvocacaoDto['documentos']): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(abertoComDocumentos(1, { documentos }), [CONVOCACAO]);
    await pagina.irAosDocumentos();
  };
  const remover = async (): Promise<void> => {
    pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
    await pagina.assentar();
    await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1'), null);
  };
  const anexar = async (): Promise<void> => {
    await pagina.anexar();
    await pagina.aceitarInicio();
    await pagina.aceitarConfirmacao();
  };
  const secao = (): string => semEspacos(pagina.tela.querySelector('.formulario-candidato__secao'));
  /** Aciona o botão da seção seguinte e diz se a tela continua nos documentos. */
  const ficaAoAvancar = async (): Promise<boolean> => {
    const botoes = pagina.tela.querySelectorAll<HTMLButtonElement>('ui-anterior-e-seguinte button');
    botoes[botoes.length - 1].click();
    await pagina.assentar();
    return pagina.tela.querySelector('insc-documentos-da-inscricao') !== null;
  };

  it('retirado o único arquivo, a seção fica pendente antes da releitura', async () => {
    await abrir(comLaudo(VERIFICADO));

    await remover();

    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(FALTA_UM);
    await pagina.reler(abertoComDocumentos(2));
    expect(secao()).toContain(FALTA_UM);
  });

  it('anexado o arquivo, espera a verificação, e o aceito conclui a seção', async () => {
    await abrir(comLaudo());
    await anexar();
    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(AGUARDE);

    await pagina.reler(abertoComDocumentos(3, { documentos: comLaudo(EM_VERIFICACAO) }));
    await pagina.atender(await pagina.pedidoDaPrevia(ATE_REPETIR), comLaudo(VERIFICADO));

    expect(secao()).not.toContain(AGUARDE);
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('o arquivo recusado aparece recusado, e a seção aceita outro', async () => {
    await abrir(comLaudo());
    await anexar();
    const documentos = comLaudo(RECUSADO, 'O arquivo tem senha.');
    await pagina.reler(abertoComDocumentos(3, { documentos }));

    expect(secao()).toContain('O arquivo tem senha.');
    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(FALTA_UM);
    expect(pagina.tela.querySelector<HTMLInputElement>('input[type="file"]')?.disabled).toBe(false);
  });

  it('se a releitura falha, a verificação segue até o resultado', async () => {
    await abrir(comLaudo());
    await anexar();
    await pagina.atender(pagina.pedidoA('GET', ''), ...INDISPONIVEL);
    expect(semEspacos(pagina.tela)).toContain('Não foi possível atualizar o formulário');
    expect(secao()).toContain(AGUARDE);

    await pagina.atender(await pagina.pedidoDaPrevia(ATE_REPETIR), comLaudo(VERIFICADO));

    expect(secao()).not.toContain(AGUARDE);
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('o envio durante a releitura cancela o pedido anterior, e o arquivo continua na tela', async () => {
    // O arquivo enviado depois tem identificador próprio: o servidor não reaproveita o de um retirado.
    const arquivoAnterior = { ...arquivoNaSituacao(VERIFICADO), arquivoId: 'arquivo-anterior' };
    await abrir(
      documentosDaFase(documentoPedido(LAUDO, { arquivos: [arquivoAnterior], ...ATENDIDO })),
    );
    pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
    await pagina.assentar();
    await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-anterior'), null);
    const releituraDaRetirada = pagina.pedidoA('GET', '');
    await anexar();

    expect(releituraDaRetirada.cancelled).toBe(true);
    expect(await ficaAoAvancar()).toBe(true);
    expect(secao()).toContain(AGUARDE);
    await pagina.reler(abertoComDocumentos(4, { documentos: comLaudo(VERIFICADO) }));
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('durante a releitura, a consulta da verificação espera', async () => {
    await abrir(comLaudo());
    await anexar();
    await pagina.assentar(ATE_REPETIR);

    // Só a releitura está em andamento: `reler` falha se houver outro pedido no lugar dela.
    await pagina.reler(abertoComDocumentos(3, { documentos: comLaudo(VERIFICADO) }));
    pagina.cenario.conferirPedidos();
    expect(secao()).not.toContain(AGUARDE);
  });

  it('se a consulta falha, deixa tentar de novo e continua a acompanhar', async () => {
    await abrir(comLaudo(EM_VERIFICACAO));
    await pagina.atender(await pagina.pedidoDaPrevia(ATE_REPETIR), ...INDISPONIVEL);
    expect(secao()).toContain(AGUARDE);

    pagina.clicar('Tentar de novo');
    await pagina.atender(await pagina.pedidoDaPrevia(), ...INDISPONIVEL);
    const repetida = await pagina.pedidoDaPrevia(esperaDaConsulta(2) + ESPERA_DA_CONSULTA_MS);
    await pagina.atender(repetida, comLaudo(VERIFICADO));

    expect(secao()).not.toContain('Tentar de novo');
    expect(await ficaAoAvancar()).toBe(false);
  });

  it('com o documento pendente, volta à seção anterior e salva o rascunho', async () => {
    await abrir(comLaudo(VERIFICADO));
    await remover();
    await pagina.reler(abertoComDocumentos(2));
    expect(await ficaAoAvancar()).toBe(true);

    pagina.irAoPasso('Dados pessoais');
    await pagina.assentar();
    expect(pagina.tela.querySelector('insc-documentos-da-inscricao')).toBeNull();

    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-2"');
    pagina.responder(pedido, abertoComDocumentos(3));
  });
});

import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { esperaDaConsulta } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import {
  type FormularioDaConvocacaoDto,
  type RascunhoDaConvocacaoRequest,
  SituacaoDoArquivoDoCandidatoCodigo,
  SituacaoDoDocumentoCodigo,
} from '@uniplus/shared-data/selecao';

import { ESPERA_DA_CONSULTA_MS } from '../formulario/consulta-da-avaliacao';
import { falhaDoArmazenamento } from '../formulario/envio-de-documentos-da-inscricao.testing';
import { ABERTO, CONVOCACAO, ENCERRADO, recusaDaApi } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  arquivoNaSituacao,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { abertoComFamilia, semEspacos } from './formulario-da-convocacao.page.testing';

const { EM_VERIFICACAO, VERIFICADO, RECUSADO, REENVIO_NECESSARIO } =
  SituacaoDoArquivoDoCandidatoCodigo;
const AGUARDE_O_DOCUMENTO =
  'Aguarde o documento terminar de ser enviado ou removido para salvar o rascunho.';

/** A primeira espera da verificação e, em seguida, a da consulta. */
const ESPERA_ATE_A_PRIMEIRA_CONSULTA = esperaDaConsulta(0) + ESPERA_DA_CONSULTA_MS;

/** O laudo com um arquivo, na situação dada. */
const comLaudo = (
  codigo: SituacaoDoArquivoDoCandidatoCodigo,
  mensagem: string | null = null,
): FormularioDaConvocacaoDto['documentos'] =>
  documentosDaFase(documentoPedido(LAUDO, { arquivos: [arquivoNaSituacao(codigo, mensagem)] }));

describe('os documentos do formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (aberto?: FormularioDaConvocacaoDto): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(aberto);
    await pagina.irAosDocumentos();
  };
  const salvarEstaBloqueado = (): boolean =>
    pagina.botao('Salvar rascunho')?.getAttribute('aria-disabled') === 'true';

  it('mostra cada documento que a API pede', async () => {
    await abrir(
      abertoComDocumentos(1, {
        documentos: documentosDaFase(documentoPedido(LAUDO), documentoPedido(RENDA)),
      }),
    );
    expect(pagina.documentos()).toEqual([LAUDO, RENDA]);
  });

  it('com o documento enviado, segue avisando que o formulário não foi enviado', async () => {
    const documentos = documentosDaFase(
      documentoPedido(LAUDO, { ...ATENDIDO, arquivos: [arquivoNaSituacao(VERIFICADO)] }),
    );
    await abrir(abertoComDocumentos(1, { documentos }));

    pagina.responder(pagina.salvar(), abertoComDocumentos(2, { documentos }));
    await pagina.assentar();

    const situacao = pagina.tela.querySelector('.lista-de-documentos__situacao');
    expect(situacao?.textContent?.trim()).toBe('Enviado');
    expect(semEspacos(pagina.tela)).toContain('mas o formulário ainda não foi enviado');
  });

  it('sem documento pedido, diz que nada é pedido', async () => {
    await abrir(abertoComDocumentos(1, { documentos: documentosDaFase() }));

    expect(semEspacos(pagina.tela)).toContain(
      'Com as respostas dadas até agora, nenhum documento é pedido neste formulário.',
    );
  });

  it('anexa pelas rotas da convocação, relê e salva o rascunho seguinte com a versão nova', async () => {
    await abrir();
    await pagina.anexar();
    expect(salvarEstaBloqueado()).toBe(true);
    expect(semEspacos(pagina.tela)).toContain(AGUARDE_O_DOCUMENTO);
    await pagina.aceitarInicio();
    await pagina.aceitarConfirmacao();
    expect(salvarEstaBloqueado()).toBe(true);
    await pagina.reler(abertoComDocumentos(3, { documentos: comLaudo(VERIFICADO) }));

    expect(semEspacos(pagina.documento(LAUDO))).toContain('Arquivo 3');
    expect(semEspacos(pagina.tela)).not.toContain(AGUARDE_O_DOCUMENTO);
    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-3"');
    pagina.responder(pedido, abertoComDocumentos(4, { documentos: comLaudo(VERIFICADO) }));

    const urls = pagina.cenario.pedidos.map((p) => p.url);
    expect(urls.every((url) => url.includes('/inscricao/convocacoes'))).toBe(true);
  });

  it('início aceito e armazenamento fora do ar: o que foi digitado fica e é salvo com a versão nova', async () => {
    pagina = await PaginaComDocumentos.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    const previa = await pagina.pedidoDaPrevia();
    await pagina.atender(previa, documentosDaFase(documentoPedido(LAUDO)));
    await pagina.irAosDocumentos();
    PaginaComDocumentos.armazenamento.enviar.mockReturnValue(falhaDoArmazenamento(0));

    await pagina.anexar();
    await pagina.aceitarInicio();
    await pagina.reler(abertoComDocumentos(2));

    expect(pagina.botaoDoDocumento(LAUDO, 'Tentar novamente')).toBeDefined();
    expect(pagina.resultado()).toBeNull();
    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-2"');
    expect(pedido.request.body).toMatchObject({ respostas: { ESCOLA: 'Escola Nova' } });
    pagina.responder(pedido, abertoComDocumentos(3, { respostas: { ESCOLA: 'Escola Nova' } }));
  });

  it('o que outra janela mudou durante o envio aparece para conferir e não é apagado', async () => {
    await abrir();
    await pagina.anexar();
    await pagina.aceitarInicio();
    await pagina.aceitarConfirmacao();
    await pagina.reler(abertoComDocumentos(5, { respostas: { ESCOLA: 'Escola da outra janela' } }));

    const aviso = pagina.tela.querySelector<HTMLElement>(
      '[role="group"][aria-label="Atualização do formulário"]',
    );
    expect(semEspacos(aviso)).toContain(
      'O formulário mudou em outra janela ou aparelho depois que você o abriu. O que você digitou ' +
        'continua na tela. Confira suas respostas e salve o rascunho.',
    );
    expect(document.activeElement).toBe(aviso);
    const pedido = pagina.salvar();
    expect(pedido.request.headers.get('If-Match')).toBe('"revisao-5"');
    expect(pedido.request.body).toMatchObject({ respostas: { ESCOLA: 'Escola da outra janela' } });
    pagina.responder(pedido, abertoComDocumentos(6));
  });

  it('o prazo que se encerra antes da confirmação recusa o arquivo e encerra o formulário', async () => {
    await abrir();
    await pagina.anexar();
    await pagina.aceitarInicio();
    const confirmacao = pagina.pedidoA('POST', '/documentos/envios/arquivo-1/confirmacao');
    await pagina.atender(
      confirmacao,
      ...recusaDaApi(422, 'Não foi possível confirmar', {
        errors: [
          { field: null, code: 'uniplus.teste.prazo', message: 'O prazo de envio se encerrou.' },
          { field: 'arquivo', code: 'uniplus.teste.arquivo', message: 'O arquivo está vazio.' },
        ],
      }),
    );
    const laudo = documentoPedido(LAUDO, { acoes: { podeEnviarArquivo: false } });
    await pagina.reler(
      abertoComDocumentos(2, { resumo: ENCERRADO, documentos: documentosDaFase(laudo) }),
    );

    expect(semEspacos(pagina.documento(LAUDO))).toContain(
      'O prazo de envio se encerrou. O arquivo está vazio.',
    );
    expect(semEspacos(pagina.tela)).toContain('O prazo terminou e o formulário não foi enviado');
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();
  });

  it('com o prazo encerrado e respostas não salvas, impede o envio sem esperar a lista nova', async () => {
    pagina = await PaginaComDocumentos.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), abertoComDocumentos(1).documentos);
    await pagina.irAosDocumentos();
    await pagina.anexar();
    await pagina.atender(pagina.pedidoA('POST', '/documentos/envios'), ...recusaDaApi(422, 'Não.'));
    await pagina.reler(abertoComDocumentos(2, { resumo: ENCERRADO }));

    const zona = pagina.documento(LAUDO)?.querySelector<HTMLButtonElement>('.uni-uploader__drop');
    expect(zona?.disabled).toBe(true);
    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase());
  });

  it.each([
    [VERIFICADO, null, 'Arquivo 3'],
    [RECUSADO, 'O arquivo tem senha.', 'O arquivo tem senha.'],
    [REENVIO_NECESSARIO, 'Envie o arquivo outra vez.', 'Envie o arquivo outra vez.'],
  ])('acompanha a verificação até %s, sem reler o formulário', async (codigo, mensagem, texto) => {
    await abrir(abertoComDocumentos(1, { documentos: comLaudo(EM_VERIFICACAO) }));
    expect(semEspacos(pagina.tela)).toContain(
      'Aguarde a verificação dos documentos obrigatórios para seguir com o formulário.',
    );

    const previa = await pagina.pedidoDaPrevia(ESPERA_ATE_A_PRIMEIRA_CONSULTA);
    await pagina.atender(previa, comLaudo(codigo, mensagem));

    expect(semEspacos(pagina.documento(LAUDO))).toContain(texto);
    await pagina.assentar(30_000);
    pagina.cenario.conferirPedidos();
  });

  it('com a aba oculta, a verificação espera a volta', async () => {
    await abrir(abertoComDocumentos(1, { documentos: comLaudo(EM_VERIFICACAO) }));
    const visibilidade = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    await pagina.assentar(60_000);
    pagina.cenario.conferirPedidos();

    visibilidade.mockRestore();
    document.dispatchEvent(new Event('visibilitychange'));
    await pagina.assentar(10_000);
    await pagina.atender(await pagina.pedidoDaPrevia(), comLaudo(VERIFICADO));
    expect(pagina.botaoDoDocumento(LAUDO, 'Baixar')).toBeDefined();
  });

  describe('a remoção', () => {
    const removerEConfirmar = async (): Promise<void> => {
      pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
      await pagina.assentar();
      pagina.clicar('Remover arquivo');
      await pagina.assentar();
    };

    it('avisa que o arquivo sai das outras convocações, e desistir não remove', async () => {
      await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));
      pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
      await pagina.assentar();
      expect(semEspacos(pagina.documento(LAUDO)?.querySelector('dialog'))).toContain(
        'Este arquivo vale para todas as suas convocações.',
      );

      pagina.clicar('Manter arquivo');
      await pagina.assentar();
      pagina.cenario.conferirPedidos();
      expect(semEspacos(pagina.documento(LAUDO))).toContain('Arquivo 3');
    });

    it('de quem tem uma convocação só, sai na hora', async () => {
      pagina = await PaginaComDocumentos.abrir(
        abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }),
        [CONVOCACAO],
      );
      await pagina.irAosDocumentos();
      pagina.botaoDoDocumento(LAUDO, 'Remover')?.click();
      await pagina.assentar();

      await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1'), null);
      await pagina.reler(abertoComDocumentos(2));
      expect(semEspacos(pagina.documento(LAUDO))).not.toContain('Arquivo 3');
    });

    it('confirmada, remove pela rota da convocação e relê', async () => {
      await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));
      await removerEConfirmar();
      await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1'), null);
      await pagina.reler(abertoComDocumentos(2));

      expect(semEspacos(pagina.documento(LAUDO))).not.toContain('Arquivo 3');
      expect(salvarEstaBloqueado()).toBe(false);
    });

    it('devolve o foco ao botão ao desistir e leva ao envio quando o arquivo sai', async () => {
      await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));
      document.body.append(pagina.tela);
      const remover = pagina.botaoDoDocumento(LAUDO, 'Remover');
      remover?.focus();
      remover?.click();
      await pagina.assentar();
      pagina.clicar('Manter arquivo');
      await pagina.assentar();
      expect(document.activeElement).toBe(remover);

      await removerEConfirmar();
      await pagina.atender(pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1'), null);
      await pagina.reler(abertoComDocumentos(2));
      await pagina.assentar();
      const zona = pagina.documento(LAUDO)?.querySelector('.uni-uploader__drop');
      expect(document.activeElement).toBe(zona);
      pagina.tela.remove();
    });

    it('repetida depois de a rede cair, usa a mesma chave e termina sem erro', async () => {
      await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));
      await removerEConfirmar();
      const primeira = pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1');
      primeira.error(new ProgressEvent('error'));
      await pagina.assentar();
      await pagina.reler(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));

      await removerEConfirmar();
      const segunda = pagina.pedidoA('DELETE', '/documentos/arquivos/arquivo-1');
      expect(segunda.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
        primeira.request.context.get(IDEMPOTENCY_KEY_TOKEN),
      );
      await pagina.atender(segunda, null);
      await pagina.reler(abertoComDocumentos(2));

      expect(semEspacos(pagina.documento(LAUDO))).not.toContain('Arquivo 3');
      expect(pagina.documento(LAUDO)?.querySelector('[data-recusa]')).toBeNull();
    });
  });

  it('o arquivo enviado em outra convocação já aparece aqui, para baixar', async () => {
    await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));

    expect(semEspacos(pagina.documento(LAUDO))).toContain('Arquivo 3');
    expect(pagina.botaoDoDocumento(LAUDO, 'Baixar')).toBeDefined();
    expect(pagina.cenario.pedidos.map((p) => p.method)).toEqual(['GET', 'GET']);
  });

  it('baixar usa a rota comum da inscrição, e a recusa aparece junto do documento', async () => {
    await abrir(abertoComDocumentos(1, { documentos: comLaudo(VERIFICADO) }));
    pagina.botaoDoDocumento(LAUDO, 'Baixar')?.click();
    await pagina.assentar();

    const pedido = pagina.pedidoDeAcesso('arquivo-1');
    await pagina.atender(pedido, ...recusaDaApi(422, 'O arquivo ainda não pode ser baixado.'));
    expect(semEspacos(pagina.documento(LAUDO))).toContain('O arquivo ainda não pode ser baixado.');
  });

  it('o documento de cada pessoa da família só recebe arquivo depois de ela estar salva', async () => {
    const daPessoa = (ocorrenciaId: string) =>
      documentoPedido(RENDA, {
        grupoCodigo: 'FAMILIA',
        ocorrenciaId,
        grupoDoFormularioParaRepeticao: 'FAMILIA',
      });
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, { documentos: documentosDaFase(daPessoa('um'), daPessoa('dois')) }),
    );
    pagina.incluirPessoa();
    const daInclusao = await pagina.pedidoDaPrevia();
    const pessoas = (daInclusao.request.body as RascunhoDaConvocacaoRequest).grupos?.['FAMILIA'];
    const nova = pessoas?.at(-1)?.id ?? '';
    pagina.digitar(`FAMILIA.${nova}.RENDA`, '300');
    const daRenda = await pagina.pedidoDaPrevia();
    await pagina.atender(
      daRenda,
      documentosDaFase(daPessoa('um'), daPessoa('dois'), daPessoa(nova)),
    );
    await pagina.irAosDocumentos();

    expect(pagina.documentos()).toHaveLength(2);
    expect(semEspacos(pagina.tela)).toContain('Salve o rascunho para enviar o arquivo de');
  });

  it('sem a seção de documentos, mudar uma resposta não consulta a API', async () => {
    pagina = await PaginaComDocumentos.abrir(abertoComFamilia(1));
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.assentar(5_000);

    expect(pagina.cenario.pedidos.map((p) => p.method)).toEqual(['GET', 'GET']);
  });

  it.each([
    ['com arquivo recusado', comLaudo(RECUSADO, 'O arquivo tem senha.')],
    [
      'com documento atendido',
      documentosDaFase(
        documentoPedido(LAUDO, {
          arquivos: [arquivoNaSituacao(VERIFICADO)],
          situacao: { codigo: SituacaoDoDocumentoCodigo.SATISFEITA, rotulo: 'Atendido' },
        }),
      ),
    ],
  ])('não apresenta violação de acessibilidade %s', async (_, documentos) => {
    await abrir(abertoComDocumentos(1, { resumo: ABERTO, documentos }));
    vi.useRealTimers();

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});

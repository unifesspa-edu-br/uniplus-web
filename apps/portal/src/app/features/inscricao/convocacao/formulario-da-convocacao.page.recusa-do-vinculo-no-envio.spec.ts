import type { TestRequest } from '@angular/common/http/testing';
import { afterEach, describe, expect, it } from 'vitest';
import {
  type FormularioDaConvocacaoDto,
  SituacaoDoVinculoAtivoCodigo as Situacao,
} from '@uniplus/shared-data/selecao';

import {
  ABERTO,
  ENCERRADO,
  comEnvio,
  consultaDeVinculo,
  reciboDoEnvio,
  recusaDaApi,
} from './convocacao.testing';
import {
  LAUDO,
  ATENDIDO,
  PaginaComDocumentos,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

const ENVIADO = comEnvio(ABERTO);
const COM_MUDANCA = { ...ENVIADO, alteracaoNaoEnviada: true };
const AVISO_DA_MUDANCA = 'Você mudou documentos e ainda não enviou o formulário de novo';
const DESFAZER = 'Desfazer as mudanças nos documentos';
const CANCELADA = 'Esta inscrição foi cancelada.';

const pendente = (
  revisao: number,
  ajustes: Partial<FormularioDaConvocacaoDto> = {},
): FormularioDaConvocacaoDto =>
  abertoComDocumentos(revisao, {
    consultaDeVinculo: consultaDeVinculo(Situacao.PENDENTE),
    documentos: documentosDaFase(documentoPedido(LAUDO, ATENDIDO)),
    ...ajustes,
  });

describe('a verificação do vínculo que impede enviar', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (ajustes: Partial<FormularioDaConvocacaoDto> = {}): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(pendente(1, ajustes));
  };
  const recusar = (code: string): Promise<void> =>
    pagina.atender(pagina.cenario.pedidoDeVerificar(), ...recusaDaApi(422, 'Recusado', { code }));
  const recusarPorCancelamento = (): Promise<void> =>
    recusar('uniplus.selecao.inscricao.inscricao_cancelada');
  const recusarPorPrazo = (): Promise<void> =>
    recusar('uniplus.selecao.formulario_processo.envio_fora_do_prazo');
  const focarNaUltimaSecao = (nome: string): void => {
    pagina.irAoPasso('Revisão');
    pagina.botao(nome)?.focus();
    expect(document.activeElement).toBe(pagina.botao(nome));
  };
  const acoes = (): Element | null => pagina.tela.querySelector('ptl-acoes-da-inscricao');
  const titulo = (): Element | null => pagina.tela.querySelector('h1');
  const pedidosFeitos = (method: string, fim: string): number =>
    pagina.cenario.pedidos.filter((p) => p.method === method && p.url.endsWith(fim)).length;

  it.each([
    ['enviar', ABERTO, 'Enviar formulário'],
    ['enviar de novo', ENVIADO, 'Enviar de novo'],
  ])('recusada, tira o botão de %s, e o foco dele vai ao aviso', async (_, resumo, nome) => {
    await abrir({ resumo });
    focarNaUltimaSecao(nome);
    await recusarPorCancelamento();

    expect(acoes()).toBeNull();
    expect(semEspacos(pagina.avisoDoVinculo())).toContain(CANCELADA);
    expect(document.activeElement).toBe(pagina.avisoDoVinculo());
  });

  it('fora do prazo, relê, tira o botão de enviar, e o foco dele vai ao título', async () => {
    await abrir();
    focarNaUltimaSecao('Enviar formulário');
    await recusarPorPrazo();
    const consulta = consultaDeVinculo(Situacao.PENDENTE, { podeVerificar: false });
    await pagina.reler(pendente(1, { resumo: ENCERRADO, consultaDeVinculo: consulta }));

    expect(acoes()).toBeNull();
    expect(document.activeElement).toBe(titulo());
  });

  describe('com documento mudado depois do envio', () => {
    it('recusada, tira o botão de desfazer, e sair não pede um novo envio', async () => {
      await abrir({ resumo: COM_MUDANCA });
      pagina.botao(DESFAZER)?.focus();
      await recusarPorCancelamento();

      expect(pagina.alerta(AVISO_DA_MUDANCA)).toBeUndefined();
      expect(pagina.botao(DESFAZER)).toBeUndefined();
      expect(document.activeElement).toBe(pagina.avisoDoVinculo());
      expect(await pagina.fixture.componentInstance.confirmarSaida()).toBe(true);
    });

    it('recusada com a confirmação aberta, fecha a confirmação sem desfazer', async () => {
      await abrir({ resumo: COM_MUDANCA });
      pagina.clicar(DESFAZER);
      pagina.botao('Desfazer as mudanças')?.focus();
      await recusarPorCancelamento();

      expect(pagina.tela.querySelector('dialog[open]')).toBeNull();
      expect(document.activeElement).toBe(pagina.avisoDoVinculo());
      expect(pedidosFeitos('DELETE', '/correcao-pendente')).toBe(0);
    });

    it('fora do prazo, relê e tira o botão de desfazer', async () => {
      await abrir({ resumo: COM_MUDANCA });
      pagina.botao(DESFAZER)?.focus();
      await recusarPorPrazo();
      await pagina.reler(
        pendente(1, { resumo: { ...comEnvio(ENCERRADO), alteracaoNaoEnviada: true } }),
      );

      expect(pagina.botao(DESFAZER)).toBeUndefined();
      expect(document.activeElement).toBe(titulo());
    });
  });

  describe('recusada com um envio em andamento', () => {
    const enviarESerRecusada = async (): Promise<TestRequest> => {
      await abrir();
      const envio = pagina.enviar();
      await recusarPorCancelamento();
      return envio;
    };

    it('mostra o recibo do envio aceito, e a releitura não volta a permitir enviar', async () => {
      const envio = await enviarESerRecusada();
      await pagina.atender(envio, ...reciboDoEnvio(1, 2));
      await pagina.reler(pendente(2, { resumo: COM_MUDANCA }));

      const resultado = semEspacos(pagina.resultado('Resultado do envio'));
      expect(resultado).toContain('Número do comprovante 1');
      expect(acoes()).toBeNull();
      expect(pagina.botao(DESFAZER)).toBeUndefined();
      await pagina.irAosDocumentos();
      const anexar = pagina.documento(LAUDO)?.querySelector<HTMLButtonElement>('button');
      expect(anexar?.disabled).toBe(true);
    });

    it('não manda enviar de novo quando o formulário mudou no servidor', async () => {
      const envio = await enviarESerRecusada();
      const code = 'uniplus.selecao.inscricao.precondicao_falhou';
      await pagina.atender(envio, ...recusaDaApi(412, 'Mudou', { code }));
      await pagina.reler(pendente(5));

      const resultado = semEspacos(pagina.resultado('Resultado do envio'));
      expect(resultado).toContain('O envio não foi feito');
      expect(resultado).not.toContain('envie de novo');
      expect(acoes()).toBeNull();
    });
  });
});

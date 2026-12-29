import type { TestRequest } from '@angular/common/http/testing';
import axe from 'axe-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type {
  FormularioDaConvocacaoDto,
  RascunhoDaConvocacaoRequest,
} from '@uniplus/shared-data/selecao';

import { ABERTO, ENCERRADO, comEnvio, recusaDaApi, reciboDoEnvio } from './convocacao.testing';
import {
  ATENDIDO,
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { corpoDe, semEspacos } from './formulario-da-convocacao.page.testing';

const ENVIADO = comEnvio(ABERTO);
const COM_MUDANCA = { ...ENVIADO, alteracaoNaoEnviada: true };
const AVISO_DA_MUDANCA = 'Você mudou documentos e ainda não enviou o formulário de novo';
const DESFAZER = 'Desfazer as mudanças nos documentos';
const SO_COM_NOVO_ENVIO = 'O arquivo só vale depois que você enviar o formulário de novo.';

/** O formulário já enviado foi aceito com o laudo: ele não volta como documento que falta. */
const comLaudoEnviado: typeof abertoComDocumentos = (revisao, ajustes) =>
  abertoComDocumentos(revisao, {
    documentos: documentosDaFase(documentoPedido(LAUDO, ATENDIDO)),
    ...ajustes,
  });

/** Facultativo: a pessoa acrescentada vai no envio mesmo sem o arquivo dela. */
const daPessoa = (ocorrenciaId: string) =>
  documentoPedido(RENDA, {
    obrigatorio: false,
    grupoCodigo: 'FAMILIA',
    ocorrenciaId,
    grupoDoFormularioParaRepeticao: 'FAMILIA',
  });

describe('o formulário já enviado, com o prazo aberto', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const abrir = async (ajustes: Partial<FormularioDaConvocacaoDto> = {}): Promise<void> => {
    pagina = await PaginaComDocumentos.abrir(comLaudoEnviado(1, { resumo: ENVIADO, ...ajustes }));
  };
  const sair = (): boolean | Promise<boolean> => {
    const resposta = pagina.fixture.componentInstance.confirmarSaida();
    pagina.fixture.detectChanges();
    return resposta;
  };

  it('mostra o que foi enviado, sem rascunho, e a mudança segue num novo envio', async () => {
    await abrir();
    expect(pagina.valorDe('ESCOLA')).toBe('Escola Antiga');
    expect(pagina.botao('Salvar rascunho')).toBeUndefined();

    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase());
    const pedido = pagina.enviar('Enviar as alterações');

    expect(corpoDe(pedido).respostas).toMatchObject({ ESCOLA: 'Escola Nova' });
    await pagina.atender(pedido, ...reciboDoEnvio(2, 2));
    await pagina.reler(
      comLaudoEnviado(2, { resumo: ENVIADO, respostas: { ESCOLA: 'Escola Nova' } }),
    );
    expect(semEspacos(pagina.resultado('Resultado do envio'))).toContain('Número do comprovante 2');
  });

  it.each([
    ['aberto', ENVIADO],
    ['encerrado', comEnvio(ENCERRADO)],
  ])('com o prazo %s, leva ao comprovante do último envio', async (_, resumo) => {
    await abrir({ resumo: { ...resumo, numeroDoUltimoComprovante: 3 } });

    const link = [...pagina.tela.querySelectorAll('a')].find(
      (a) => semEspacos(a) === 'Ver o comprovante do último envio',
    );
    expect(link?.getAttribute('href')).toMatch(/\/formularios\/HABILITACAO\/comprovantes\/3$/);
  });

  it('cada novo envio tem a sua chave', async () => {
    await abrir();
    const primeiro = pagina.enviar('Enviar de novo');
    await pagina.atender(primeiro, ...reciboDoEnvio(2, 1));
    await pagina.reler(comLaudoEnviado(1, { resumo: ENVIADO }));
    const segundo = pagina.enviar('Enviar de novo');

    const chaveDe = (pedido: TestRequest) => pedido.request.headers.get('Idempotency-Key');
    expect(chaveDe(segundo)).not.toBe(chaveDe(primeiro));
    await pagina.atender(segundo, ...recusaDaApi(422, 'Recusado'));
  });

  describe('a pessoa acrescentada na família depois do envio', () => {
    const acrescentar = async (): Promise<string> => {
      await abrir({ documentos: documentosDaFase(daPessoa('um')) });
      pagina.incluirPessoa();
      const previa = await pagina.pedidoDaPrevia();
      const { grupos } = previa.request.body as RascunhoDaConvocacaoRequest;
      const nova = grupos?.['FAMILIA']?.at(-1)?.id ?? '';
      pagina.digitar(`FAMILIA.${nova}.RENDA`, '300');
      const comRenda = await pagina.pedidoDaPrevia();
      await pagina.atender(comRenda, documentosDaFase(daPessoa('um'), daPessoa(nova)));
      return nova;
    };

    it('recebe arquivo sem estar salva, com o aviso de quando ele vale', async () => {
      await acrescentar();
      await pagina.irAosDocumentos();

      expect(pagina.documentos()).toHaveLength(2);
      expect(semEspacos(pagina.tela).split(SO_COM_NOVO_ENVIO)).toHaveLength(2);
      expect(semEspacos(pagina.tela)).not.toContain('Salve o rascunho');
    });

    it('não se perde com o arquivo enviado e vai no envio com o mesmo identificador', async () => {
      const nova = await acrescentar();
      await pagina.irAosDocumentos();
      const nome = pagina.documentos().at(-1) ?? '';
      await pagina.anexar(nome);
      const inicio = pagina.pedidoA('POST', '/documentos/envios');
      expect(inicio.request.body).toMatchObject({ ocorrenciaId: nova });
      await pagina.atender(inicio, ...recusaDaApi(503, 'Ocupado.'));
      await pagina.reler(
        comLaudoEnviado(2, { resumo: COM_MUDANCA, documentos: documentosDaFase() }),
      );
      await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase(daPessoa(nova)));

      const pedido = pagina.enviar('Enviar as alterações');
      expect(pedido.request.headers.get('If-Match')).toBe('"revisao-2"');
      expect(corpoDe(pedido).grupos?.['FAMILIA']?.at(-1)).toEqual({
        id: nova,
        respostas: { RENDA: 300 },
      });
      await pagina.atender(pedido, ...recusaDaApi(422, 'Recusado'));
    });
  });

  describe('com documento mudado depois do envio', () => {
    const desfazer = async (): Promise<TestRequest> => {
      await abrir({ resumo: COM_MUDANCA });
      const botao = pagina.botao(DESFAZER);
      expect(botao).toBeDefined();
      botao?.focus();
      expect(document.activeElement).toBe(botao);
      pagina.clicar(DESFAZER);
      await pagina.assentar();
      pagina.clicar('Desfazer as mudanças');
      await pagina.assentar();
      return pagina.pedidoA('DELETE', '/correcao-pendente');
    };

    it('avisa que a mudança ainda não vale, e desistir de desfazer não muda nada', async () => {
      await abrir({ resumo: COM_MUDANCA });
      expect(semEspacos(pagina.alerta(AVISO_DA_MUDANCA))).toContain(
        'Valem os documentos do seu último envio.',
      );

      pagina.clicar(DESFAZER);
      pagina.clicar('Voltar');
      await pagina.assentar();
      expect(pagina.cenario.pedidos.some((p) => p.method === 'DELETE')).toBe(false);
    });

    it('desfazer, depois de confirmado, relê e tira o aviso, com o foco no título', async () => {
      const pedido = await desfazer();
      expect(pagina.botao('Desfazendo…')?.getAttribute('aria-busy')).toBe('true');
      await pagina.atender(pedido, null, { status: 204, statusText: 'No Content' });
      expect(pagina.anuncios()).not.toContain('Não há mudança nos documentos por enviar.');
      await pagina.reler(comLaudoEnviado(2, { resumo: ENVIADO }));

      expect(pagina.alerta(AVISO_DA_MUDANCA)).toBeUndefined();
      expect(document.activeElement).toBe(pagina.tela.querySelector('h1'));
      expect(pagina.anuncios()).toContain('Não há mudança nos documentos por enviar.');
      expect(await sair()).toBe(true);
    });

    it('se já não havia o que desfazer, conta como desfeito', async () => {
      const pedido = await desfazer();
      const code = 'uniplus.selecao.inscricao.correcao_pendente_nao_encontrada';
      await pagina.atender(pedido, ...recusaDaApi(404, 'Não encontrada', { code }));
      await pagina.reler(comLaudoEnviado(2, { resumo: ENVIADO }));

      expect(pagina.alerta(AVISO_DA_MUDANCA)).toBeUndefined();
    });

    it('aceito, mas ainda com mudança na releitura, mantém o aviso e não diz que acabou', async () => {
      const pedido = await desfazer();
      await pagina.atender(pedido, null, { status: 204, statusText: 'No Content' });
      await pagina.reler(comLaudoEnviado(2, { resumo: COM_MUDANCA }));

      expect(pagina.alerta(AVISO_DA_MUDANCA)).toBeDefined();
      expect(pagina.anuncios()).not.toContain('Não há mudança nos documentos por enviar.');
      expect(pagina.botao(DESFAZER)?.getAttribute('aria-disabled')).toBeNull();
    });

    it.each([
      ['ainda há mudança, explica junto do botão', COM_MUDANCA, true],
      ['não há mais mudança, tira o aviso e leva o foco ao título', ENVIADO, false],
    ])('se a inscrição mudou no meio e %s', async (_, resumo, continua) => {
      const pedido = await desfazer();
      const botao = pagina.botao('Desfazendo…');
      expect(botao).toBeDefined();
      expect(document.activeElement).toBe(botao);
      const code = 'uniplus.selecao.documento_da_inscricao.inscricao_alterada';
      await pagina.atender(pedido, ...recusaDaApi(409, 'A inscrição foi alterada.', { code }));
      await pagina.reler(comLaudoEnviado(2, { resumo }));

      const aviso = pagina.alerta(AVISO_DA_MUDANCA);
      expect(aviso !== undefined).toBe(continua);
      if (continua) expect(semEspacos(aviso)).toContain('A inscrição foi alterada.');
      expect(document.activeElement).toBe(continua ? botao : pagina.tela.querySelector('h1'));
    });

    it('a falha ao desfazer aparece junto do botão', async () => {
      const pedido = await desfazer();
      await pagina.atender(pedido, ...recusaDaApi(422, 'Não foi possível desfazer.'));
      await pagina.reler(comLaudoEnviado(1, { resumo: COM_MUDANCA }));

      expect(semEspacos(pagina.alerta(AVISO_DA_MUDANCA))).toContain('Não foi possível desfazer.');
    });

    it('enquanto há envio em andamento, o botão explica a espera e não abre a confirmação', async () => {
      await abrir({ resumo: COM_MUDANCA });
      const pedido = pagina.enviar('Enviar de novo');
      const botao = pagina.botao(DESFAZER);
      botao?.click();
      pagina.fixture.detectChanges();

      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      const motivo = document.getElementById(botao?.getAttribute('aria-describedby') ?? '');
      expect(semEspacos(motivo)).toBe('Aguarde o fim da operação em andamento.');
      expect(pagina.botao('Desfazer as mudanças')?.closest('dialog')?.open ?? false).toBe(false);
      await pagina.atender(pedido, ...recusaDaApi(422, 'Recusado'));
    });

    it('com a releitura que falhou, o botão manda tentar de novo em vez de esperar', async () => {
      const pedido = await desfazer();
      await pagina.atender(pedido, null, { status: 204, statusText: 'No Content' });
      await pagina.atender(pagina.cenario.pedidoDoFormulario(), ...recusaDaApi(503, 'Ocupado.'));

      const botao = pagina.botao(DESFAZER);
      const motivo = document.getElementById(botao?.getAttribute('aria-describedby') ?? '');
      expect(semEspacos(motivo)).toBe('Para desfazer as mudanças, use antes «Tentar novamente».');
    });

    it('com o prazo encerrado, não oferece desfazer nem pede confirmação ao sair', async () => {
      const resumo = { ...comEnvio(ENCERRADO), alteracaoNaoEnviada: true };
      await abrir({ resumo });

      expect(pagina.alerta(AVISO_DA_MUDANCA)).toBeUndefined();
      expect(await sair()).toBe(true);
    });
  });

  describe('sair da página', () => {
    const mensagem = (): string => semEspacos(pagina.tela.querySelector('dialog[open]'));

    it('com resposta alterada, avisa que ela se perde', async () => {
      await abrir();
      pagina.digitar('ESCOLA', 'Escola Nova');
      await pagina.atender(await pagina.pedidoDaPrevia(), documentosDaFase());
      const resposta = sair();

      expect(mensagem()).toContain('As alterações não enviadas serão perdidas.');
      pagina.clicar('Continuar no formulário');
      expect(await resposta).toBe(false);
    });

    it('com documento mudado, avisa que ele só vale com um novo envio', async () => {
      await abrir({ resumo: COM_MUDANCA });
      const resposta = sair();

      expect(mensagem()).toContain('só valem depois que você enviar o formulário de novo.');
      expect(mensagem()).not.toContain('perdidas');
      pagina.clicar('Sair');
      expect(await resposta).toBe(true);
    });
  });

  it('não apresenta violação de acessibilidade com o aviso das mudanças', async () => {
    await abrir({ resumo: COM_MUDANCA });
    vi.useRealTimers();

    const { violations } = await axe.run(pagina.tela, { rules: { region: { enabled: false } } });
    expect(violations).toEqual([]);
  });
});

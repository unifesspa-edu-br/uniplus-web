import { ExigenciaDoCalculoCodigo } from '@uniplus/shared-data/selecao';
import { LeituraParaPublicar } from './resultado-da-classificacao/leitura-para-publicar.service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  SEM_CALCULO,
  SEM_DOCUMENTO,
  comDocumento,
  documento,
} from './resultado-da-classificacao/resultado-da-classificacao.page.testing';
import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_ATOS,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

describe('Leitura antes da publicação', () => {
  let tela: TelaDePublicarDocumento;
  const rota = ROTA_PRODUTO.replace('/publicacoes', '/impedimentos-da-publicacao');
  const documentoUrl = ROTA_PRODUTO.replace('/publicacoes', '/documentos-do-resultado/documento-1');
  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => tela.controller.verify());

  it('aguarda a confirmação antes de mostrar quem assina', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    const requisicao = tela.controller.expectOne(rota);
    const campoDuranteLeitura = tela.host.querySelector('#pub-assinante');
    requisicao.flush(SEM_CALCULO);
    expect(campoDuranteLeitura).toBeNull();
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).not.toBeNull();
  });

  it('preserva o campo e o valor durante releitura com falha transitória', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    tela.preencher({ assinante: 'Reitoria' });
    const campo = tela.host.querySelector<HTMLInputElement>('#pub-assinante');
    document.body.appendChild(tela.host);
    campo?.focus();
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).toBe(campo);
    expect(document.activeElement).toBe(campo);
    const falha = problema(500, 'indisponivel', 'Indisponível');
    tela.controller.expectOne(rota).flush(falha.body, falha.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.valorDe('#pub-assinante')).toBe('Reitoria');
    expect(document.activeElement).toBe(campo);
    tela.host.remove();
  });

  it.each([401, 403])(
    'descarta a decisão após resposta %i na consulta de impedimentos',
    async (status) => {
      await tela.abrir({
        tipo: 'previsto',
        faseId: 'fase-1',
        item: item({ decideClassificacao: true }),
        politica: null,
        corrigido: null,
      });
      tela.controller.expectOne(rota).flush(SEM_CALCULO);
      await tick();
      tela.fixture.detectChanges();
      expect(tela.host.querySelector('#pub-assinante')).not.toBeNull();
      tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
      const falha = problema(status, 'acesso', 'Acesso negado');
      tela.controller.expectOne(rota).flush(falha.body, falha.opts);
      await tick();
      tela.fixture.detectChanges();
      expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    },
  );

  it.each([401, 403])(
    'descarta a decisão após resposta %i na consulta do documento',
    async (status) => {
      await tela.abrir({
        tipo: 'previsto',
        faseId: 'fase-1',
        item: item({ decideClassificacao: true }),
        politica: null,
        corrigido: null,
      });
      tela.controller.expectOne(rota).flush(SEM_CALCULO);
      await tick();
      tela.fixture.detectChanges();
      tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
      tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
      await tick();
      const falha = problema(status, 'acesso', 'Acesso negado');
      tela.controller.expectOne(documentoUrl).flush(falha.body, falha.opts);
      await tick();
      tela.fixture.detectChanges();
      expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    },
  );

  it('descarta o assinante ao trocar o item da publicação', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    tela.preencher({ assinante: 'Reitoria' });
    tela.fixture.componentRef.setInput('modo', {
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ id: 'outro-item', decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.fixture.detectChanges();
    tela.controller
      .expectOne(rota.replace(/01960000-0000-7000-0000-0000000005f1/, 'outro-item'))
      .flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.valorDe('#pub-assinante')).toBe('');
  });

  it('mantém quem assina oculto quando o cálculo exige documento ainda não gerado', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(SEM_DOCUMENTO);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    expect(tela.host.textContent).toContain('O documento do resultado não foi gerado.');
  });

  async function prepararPublicacaoManual(): Promise<void> {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    tela.preencher({ assinante: 'Reitoria' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
  }

  function respostaComImpedimento(codigo: ExigenciaDoCalculoCodigo) {
    if (codigo === ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO) {
      return { resposta: SEM_DOCUMENTO, mensagem: 'O documento do resultado não foi gerado.' };
    }
    const mensagem =
      'Declare o preenchimento das vagas: a ordem de ocupação e o quadro de remanejamento.';
    const impedimento = {
      codigo: 'uniplus.selecao.preenchimento_das_vagas.nao_declarado',
      mensagem,
    };
    return {
      resposta: {
        ...SEM_CALCULO,
        exigencia: { codigo, rotulo: 'Configuração incompleta' },
        impedimentosDaPrimeiraPublicacao: [impedimento],
      },
      mensagem,
    };
  }

  async function relerCom(resposta: typeof SEM_CALCULO): Promise<void> {
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    tela.controller.expectOne(rota).flush(resposta);
    await tick();
    tela.fixture.detectChanges();
  }

  it.each([
    ExigenciaDoCalculoCodigo.CALCULO_EXIGIDO,
    ExigenciaDoCalculoCodigo.CONFIGURACAO_INCOMPLETA,
  ])('não permite envio após a leitura informar %s', async (codigo) => {
    await prepararPublicacaoManual();
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(true);
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-cancel"]');
    expect(tela.confirmando()).toBe(false);

    const { resposta, mensagem } = respostaComImpedimento(codigo);
    await relerCom(resposta);
    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    expect(tela.host.textContent).toContain(mensagem);
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(false);
    tela.controller.expectNone(ROTA_PRODUTO);

    await relerCom(SEM_CALCULO);
    expect(tela.valorDe('#pub-assinante')).toBe('Reitoria');
  });

  it('indisponibiliza Publicar e oferece nova leitura quando a consulta falha', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    const botao = tela.host.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!botao) throw new Error('Botão de publicação ausente.');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toContain('pub-leitura');
    expect(tela.host.querySelector('#pub-leitura')?.textContent).toContain('Lendo a lista gerada.');
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(false);
    const falha = problema(500, 'indisponivel', 'Indisponível');
    tela.controller.expectOne(rota).flush(falha.body, falha.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(tela.host.querySelector('#pub-leitura')?.textContent).toContain(
      'Não foi possível ler a lista gerada.',
    );
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(false);
    const tentarNovamente = Array.from(tela.host.querySelectorAll('button')).find(
      (botao) => botao.textContent?.trim() === 'Ler de novo',
    );
    if (!tentarNovamente) throw new Error('Botão para ler de novo ausente.');
    tentarNovamente.click();
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    tela.controller.expectNone(ROTA_PRODUTO);
  });

  it('permite publicar sem lista gerada, mostra impedimentos e envia quem assina', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    const botao = tela.host.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(tela.host.querySelector('label[for="pub-assinante"]')?.textContent).toContain(
      'Quem assina',
    );
    tela.preencher({ assinante: 'Reitoria' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(true);
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const pedido = tela.controller.expectOne(ROTA_PRODUTO);
    expect(pedido.request.body).not.toHaveProperty('documentoDoResultadoId');
    expect(pedido.request.body.assinante).toBe('Reitoria');
    pedido.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
  });

  it('permite publicar a lista lida sem permissão para abrir arquivos', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush({
      ...comDocumento('PRONTO'),
      contaPodeAbrirArquivos: false,
    });
    await tick();
    tela.controller.expectOne(documentoUrl).flush({
      ...documento('PRONTO', 'Pronto'),
      contaPodeAbrirArquivos: false,
    });
    await tick();
    tela.fixture.detectChanges();
    const botao = tela.host.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
  });

  it('relê após recusa e pede outra confirmação com chave nova', async () => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    tela.controller.expectOne(documentoUrl).flush(documento('PRONTO', 'Pronto'));
    await tick();
    tela.fixture.detectChanges();
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const primeira = tela.controller.expectOne(ROTA_PRODUTO);
    const chave = primeira.request.headers.get('Idempotency-Key');
    const recusa = problema(
      422,
      'uniplus.selecao.documento_do_resultado.documento_desatualizado',
      'Lista desatualizada',
    );
    primeira.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.textoDoResumo()).toContain('Lista desatualizada');
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    tela.controller.expectOne(documentoUrl).flush(documento('PRONTO', 'Pronto'));
    await tick();
    tela.fixture.detectChanges();
    tela.controller.expectNone(ROTA_PRODUTO);
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(true);
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const segunda = tela.controller.expectOne(ROTA_PRODUTO);
    expect(segunda.request.headers.get('Idempotency-Key')).not.toBe(chave);
    segunda.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
  });
});

describe('Resposta inconclusiva da publicação', () => {
  it('repete o corpo e a chave mesmo depois de editar o formulário', async () => {
    const tela = new TelaDePublicarDocumento();
    await tela.abrir({ tipo: 'avulso' });
    tela.preencher({ tipoAtoCodigo: 'AVISO', assinante: 'Reitoria', numero: '1' });
    await tela.enviar(PRINCIPAL, 'aviso.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const primeira = tela.controller.expectOne(ROTA_ATOS);
    const corpo = primeira.request.body;
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.error(new ProgressEvent('error'));
    await tick();
    tela.fixture.detectChanges();
    tela.preencher({ numero: '2' });
    tela.clicar('button[type="submit"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const segunda = tela.controller.expectOne(ROTA_ATOS);
    expect(segunda.request.body).toEqual(corpo);
    expect(segunda.request.headers.get('Idempotency-Key')).toBe(chave);
    segunda.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
    tela.controller.verify();
  });
});

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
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
    tela.controller.expectOne(rota).flush(SEM_DOCUMENTO);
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
    tela.controller.expectOne(rota).flush(SEM_DOCUMENTO);
    await tick();
    tela.fixture.detectChanges();
    const botao = tela.host.querySelector<HTMLButtonElement>('button[type="submit"]');
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(tela.host.textContent).toContain('O documento do resultado não foi gerado.');
    expect(tela.host.querySelector('label[for="pub-assinante"]')?.textContent).toContain(
      'Quem assina',
    );
    tela.preencher({ assinante: 'Reitoria' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    expect(tela.confirmando()).toBe(true);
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

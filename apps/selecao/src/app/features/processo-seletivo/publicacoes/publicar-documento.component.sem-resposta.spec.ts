import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ModoDaPublicacao } from './modo-da-publicacao';
import {
  DOCUMENTO_ANEXO,
  DOCUMENTO_PRINCIPAL,
  ANEXOS,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

describe('Publicação sem resposta', () => {
  let tela: TelaDePublicarDocumento;
  const modo: ModoDaPublicacao = {
    tipo: 'previsto',
    item: item(),
    faseId: 'fase-1',
    politica: null,
    corrigido: null,
  };

  beforeEach(async () => {
    tela = new TelaDePublicarDocumento();
    await tela.abrir(modo);
    tela.preencher({ assinante: 'Secretaria', numero: '01/2026' });
    await tela.enviar(PRINCIPAL, 'lista.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    await tela.enviar(ANEXOS, 'anexo.pdf', DOCUMENTO_ANEXO, 'application/pdf');
  });

  afterEach(() => tela.controller.verify());

  async function confirmar(lerPrevistos = false): Promise<void> {
    tela.clicar('button[type="submit"]');
    if (lerPrevistos) await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
  }

  async function semResposta() {
    await confirmar(true);
    const requisicao = tela.controller.expectOne(ROTA_PRODUTO);
    const corpo = requisicao.request.body;
    const chave = requisicao.request.headers.get('Idempotency-Key');
    requisicao.error(new ProgressEvent('error'));
    await tick();
    tela.fixture.detectChanges();
    return { corpo, chave };
  }

  async function reabrir(outroModo: ModoDaPublicacao): Promise<void> {
    tela.fixture.componentRef.setInput('aberto', false);
    tela.fixture.detectChanges();
    tela.fixture.componentRef.setInput('modo', outroModo);
    tela.fixture.componentRef.setInput('aberto', true);
    tela.fixture.detectChanges();
    await tela.fixture.whenStable();
    tela.fixture.detectChanges();
  }

  it('repete a publicação antecipada sem nova leitura nem novo aceite', async () => {
    tela.clicar('button[type="submit"]');
    tela.controller.expectOne(ROTA_PRODUTO.replace(/\/[^/]+\/publicacoes$/, '')).flush({
      fases: [
        {
          id: 'fase-1',
          inicioDaFase: '2099-01-01T00:00:00Z',
          etapas: [],
          produtos: [{ ...modo.item, cabeRecurso: false, prazoPrevistoDoRecurso: null }],
        },
      ],
    });
    await tick();
    tela.fixture.detectChanges();
    tela.clicar('input[type="checkbox"]');
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const primeira = tela.controller.expectOne(ROTA_PRODUTO);
    const corpo = primeira.request.body;
    const chave = primeira.request.headers.get('Idempotency-Key');
    primeira.error(new ProgressEvent('error'));
    await tick();
    tela.fixture.detectChanges();
    tela.clicar('button[type="submit"]');
    tela.controller.expectNone(ROTA_PRODUTO.replace(/\/[^/]+\/publicacoes$/, ''));
    expect(tela.host.querySelector('input[type="checkbox"]')).toBeNull();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const repetida = tela.controller.expectOne(ROTA_PRODUTO);
    expect(repetida.request.body).toEqual(corpo);
    expect(repetida.request.headers.get('Idempotency-Key')).toBe(chave);
    repetida.flush({}, { status: 201, statusText: 'Created' });
    await tick();
  });

  it('o resumo não afirma que o documento deixou de ser publicado', async () => {
    await semResposta();

    expect(tela.host.querySelector('.pub__resumo .alert__title')?.textContent?.trim()).toBe(
      'Sem resposta do servidor',
    );
  });

  it('mantém campos e arquivos visíveis e não editáveis e associa o aviso ao botão', async () => {
    await semResposta();
    expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(true);
    expect((tela.host.querySelector('#pub-assinante') as HTMLInputElement).disabled).toBe(true);
    expect((tela.host.querySelector(PRINCIPAL) as HTMLInputElement).disabled).toBe(true);
    expect((tela.host.querySelector(ANEXOS) as HTMLInputElement).disabled).toBe(true);
    expect(
      (tela.host.querySelector('input[id^="pub-anexo-nome-"]') as HTMLInputElement).disabled,
    ).toBe(true);
    expect(tela.host.textContent).toContain(
      'A publicação anterior ficou sem resposta. Publicar de novo repete o mesmo pedido.',
    );
    expect(
      tela.host.querySelector('button[type="submit"]')?.getAttribute('aria-describedby'),
    ).toContain('pub-sem-resposta');
  });

  it('ao reabrir o mesmo item repete o corpo e a chave e libera após recusa definitiva', async () => {
    const anterior = await semResposta();
    await reabrir(modo);
    expect(tela.valorDe('#pub-numero')).toBe('01/2026');
    expect(tela.confirmadosNo('pub-principal-titulo')).toBe(1);
    await confirmar();
    const requisicao = tela.controller.expectOne(ROTA_PRODUTO);
    expect(requisicao.request.body).toEqual(anterior.corpo);
    expect(requisicao.request.headers.get('Idempotency-Key')).toBe(anterior.chave);
    const recusa = problema(422, 'recusa', 'Pedido recusado');
    requisicao.flush(recusa.body, recusa.opts);
    await tick();
    tela.fixture.detectChanges();
    expect((tela.host.querySelector('#pub-numero') as HTMLInputElement).disabled).toBe(false);
    expect((tela.host.querySelector(PRINCIPAL) as HTMLInputElement).disabled).toBe(false);
  });

  it('outro item e outro modo começam vazios e o item anterior continua guardado', async () => {
    await semResposta();
    await reabrir({ ...modo, item: item({ id: 'outro-item' }) });
    expect(tela.valorDe('#pub-numero')).toBe('');
    expect(tela.host.querySelector('#pub-sem-resposta')).toBeNull();
    await reabrir({ tipo: 'avulso' });
    expect(tela.valorDe('#pub-numero')).toBe('');
    expect(tela.host.querySelector('#pub-sem-resposta')).toBeNull();
    await reabrir(modo);
    expect(tela.valorDe('#pub-numero')).toBe('01/2026');
    expect(tela.host.querySelector('#pub-sem-resposta')).not.toBeNull();
  });
});

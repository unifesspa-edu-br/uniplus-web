import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LeituraParaPublicar } from './resultado-da-classificacao/leitura-para-publicar.service';
import {
  SEM_CALCULO,
  comDocumento,
  documento,
} from './resultado-da-classificacao/resultado-da-classificacao.page.testing';
import {
  DOCUMENTO_PRINCIPAL,
  PRINCIPAL,
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  tick,
} from './publicar-documento.component.testing';

describe('assinante em outro contexto de publicação', () => {
  let tela: TelaDePublicarDocumento;
  const rota = ROTA_PRODUTO.replace('/publicacoes', '/impedimentos-da-publicacao');
  const documentoUrl = ROTA_PRODUTO.replace('/publicacoes', '/documentos-do-resultado/documento-1');

  beforeEach(() => {
    tela = new TelaDePublicarDocumento();
  });
  afterEach(() => {
    tela.host.remove();
    tela.controller.verify();
  });

  async function abrirManual(): Promise<void> {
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
  }

  async function relerDocumento(): Promise<void> {
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    tela.controller.expectOne(documentoUrl).flush(documento('PRONTO', 'Pronto'));
    await tick();
    tela.fixture.detectChanges();
  }

  it.each(['#pub-assinante', '#pub-numero'])(
    'mantém foco pertinente quando surge documento gerado: %s',
    async (seletor) => {
      await abrirManual();
      document.body.appendChild(tela.host);
      const campo = tela.host.querySelector<HTMLInputElement>(seletor);
      expect(campo).not.toBeNull();
      campo?.focus();
      await relerDocumento();
      expect(tela.host.querySelector('#pub-assinante')).toBeNull();
      if (seletor === '#pub-numero') expect(document.activeElement).toBe(campo);
      else {
        expect(tela.host.contains(document.activeElement)).toBe(true);
        expect(document.activeElement?.textContent).toMatch(/documento|lista/i);
      }
    },
  );

  it('não desloca o foco quando a resposta chega após fechar', async () => {
    await abrirManual();
    document.body.appendChild(tela.host);
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    const requisicao = tela.controller.expectOne(documentoUrl);
    tela.fixture.componentRef.setInput('aberto', false);
    tela.fixture.detectChanges();
    const fora = document.createElement('button');
    document.body.appendChild(fora);
    fora.focus();
    requisicao.flush(documento('PRONTO', 'Pronto'));
    await tick();
    tela.fixture.detectChanges();
    expect(document.activeElement).toBe(fora);
    fora.remove();
  });

  it('não mostra orientação de leitura em publicação avulsa', async () => {
    await tela.abrir({ tipo: 'avulso' });
    expect(tela.host.querySelector('#pub-orientacao-assinante')).toBeNull();
  });

  it('ao reabrir outro item envia o novo assinante manual', async () => {
    await abrirManual();
    tela.preencher({ assinante: 'Reitoria' });
    tela.fixture.componentRef.setInput('aberto', false);
    tela.fixture.detectChanges();
    tela.fixture.componentRef.setInput('modo', {
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ id: 'outro-item', decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.fixture.componentRef.setInput('aberto', true);
    tela.fixture.detectChanges();
    tela.controller
      .expectOne(rota.replace('01960000-0000-7000-0000-0000000005f1', 'outro-item'))
      .flush(SEM_CALCULO);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.valorDe('#pub-assinante')).toBe('');
    tela.preencher({ assinante: 'Secretaria' });
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const pedido = tela.controller.expectOne(
      ROTA_PRODUTO.replace('01960000-0000-7000-0000-0000000005f1', 'outro-item'),
    );
    expect(pedido.request.body.assinante).toBe('Secretaria');
    pedido.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
  });

  it('não envia assinante anterior com documento gerado', async () => {
    await abrirManual();
    tela.preencher({ assinante: 'Reitoria' });
    await relerDocumento();
    await tela.enviar(PRINCIPAL, 'resultado.pdf', DOCUMENTO_PRINCIPAL, 'application/pdf');
    tela.clicar('button[type="submit"]');
    await tela.responderPrevistos();
    tela.clicar('[data-testid="confirm-dialog-confirm"]');
    const pedido = tela.controller.expectOne(ROTA_PRODUTO);
    expect(pedido.request.body).not.toHaveProperty('assinante');
    pedido.flush({ atoId: 'ato' }, { status: 201, statusText: 'Created' });
    await tick();
  });
});

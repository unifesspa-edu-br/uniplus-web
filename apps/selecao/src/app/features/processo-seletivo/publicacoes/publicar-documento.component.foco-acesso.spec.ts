import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ExigenciaDoCalculoCodigo,
  type ImpedimentosDaPublicacaoDto,
} from '@uniplus/shared-data/selecao';
import { LeituraParaPublicar } from './resultado-da-classificacao/leitura-para-publicar.service';
import { comDocumento } from './resultado-da-classificacao/resultado-da-classificacao.page.testing';
import {
  ROTA_PRODUTO,
  TelaDePublicarDocumento,
  item,
  problema,
  tick,
} from './publicar-documento.component.testing';

const MANUAL: ImpedimentosDaPublicacaoDto = {
  contaPodeAbrirArquivos: true,
  exigencia: { codigo: ExigenciaDoCalculoCodigo.SEM_CALCULO_NO_SISTEMA, rotulo: 'Sem cálculo' },
  causas: [],
  calculoId: null,
  documento: null,
  impedimentosDaPrimeiraPublicacao: [],
  conferidoEm: '2027-01-26T09:05:00Z',
};

describe('foco ao perder acesso à leitura', () => {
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

  it.each([401, 403])('move foco do assinante quando impedimentos recusam %i', async (status) => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(MANUAL);
    await tick();
    tela.fixture.detectChanges();
    document.body.appendChild(tela.host);
    const campo = tela.host.querySelector<HTMLInputElement>('#pub-assinante');
    expect(campo).not.toBeNull();
    campo?.focus();
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    const falha = problema(status, 'acesso', 'Acesso negado');
    tela.controller.expectOne(rota).flush(falha.body, falha.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    expect(document.activeElement).toBe(tela.host.querySelector('#pub-orientacao-assinante'));
    expect(document.activeElement?.textContent).toContain('Não foi possível confirmar o acesso');
  });

  it.each([
    [401, '#pub-assinante'],
    [403, '#pub-assinante'],
    [401, '#pub-numero'],
    [403, '#pub-numero'],
  ] as const)('ajusta foco com recusa %i em %s', async (status, seletor) => {
    await tela.abrir({
      tipo: 'previsto',
      faseId: 'fase-1',
      item: item({ decideClassificacao: true }),
      politica: null,
      corrigido: null,
    });
    tela.controller.expectOne(rota).flush(MANUAL);
    await tick();
    tela.fixture.detectChanges();
    document.body.appendChild(tela.host);
    const campo = tela.host.querySelector<HTMLInputElement>(seletor);
    expect(campo).not.toBeNull();
    campo?.focus();
    tela.fixture.debugElement.injector.get(LeituraParaPublicar).reler();
    tela.controller.expectOne(rota).flush(comDocumento('PRONTO'));
    await tick();
    const falha = problema(status, 'acesso', 'Acesso negado');
    tela.controller.expectOne(documentoUrl).flush(falha.body, falha.opts);
    await tick();
    tela.fixture.detectChanges();
    expect(tela.host.querySelector('#pub-assinante')).toBeNull();
    expect(document.activeElement).toBe(
      seletor === '#pub-assinante' ? tela.host.querySelector('#pub-orientacao-assinante') : campo,
    );
  });
});

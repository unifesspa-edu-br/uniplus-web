import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AnexoEditalComponent } from './anexo-edital.component';
import {
  BASE,
  DOIS_DOCUMENTOS_CONFIRMADOS,
  PROCESSO_ID,
  configurarAnexoEdital,
  problema,
  tick,
} from './anexo-edital.testing';

describe('Edital de processo cancelado sem versão', () => {
  let controller: HttpTestingController;
  let store: ProcessoSeletivoStore;
  let fixture: ReturnType<typeof TestBed.createComponent<AnexoEditalComponent>>;

  beforeEach(async () => {
    await configurarAnexoEdital();
    controller = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ProcessoSeletivoStore);
    fixture = TestBed.createComponent(AnexoEditalComponent);
    store.processoSeletivoId.set(PROCESSO_ID);
    store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.CANCELADO },
    } as never);
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  async function responderAusencia(): Promise<void> {
    const recusa = problema(422, 'uniplus.selecao.snapshot.vigente_ausente', 'Versão ausente');
    controller
      .expectOne(`${BASE}/api/selecao/processos-seletivos/${PROCESSO_ID}/snapshot-vigente`)
      .flush(recusa.body, recusa.opts);
    await tick();
    fixture.detectChanges();
  }

  it('informa que não há edital quando não existe documento confirmado', async () => {
    await responderAusencia();
    expect(fixture.nativeElement.textContent).toContain('Nenhum edital anexado');
  });

  it('informa que não identificou o oficial entre vários confirmados', async () => {
    store.documentosParaEscolha.set(DOIS_DOCUMENTOS_CONFIRMADOS);
    await responderAusencia();
    expect(fixture.nativeElement.textContent).toContain('não foi possível identificar o oficial');
  });

  it('mostra o aviso quando a leitura dos documentos falhou', async () => {
    store.avisoDocumentos.set('Não foi possível ler os documentos.');
    await responderAusencia();
    expect(fixture.nativeElement.textContent).toContain('Não foi possível ler os documentos.');
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum edital anexado');
  });
});

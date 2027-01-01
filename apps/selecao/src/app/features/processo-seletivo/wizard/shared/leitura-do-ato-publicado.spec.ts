import { Component } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH, SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../processo-seletivo.store';
import { ATO_DO_PROCESSO, SNAPSHOT_DTO } from '../passos/revisao/revisao.testing';
import { BASE, PROCESSO_ID, problema, tick } from './anexo-edital/anexo-edital.testing';
import { AnexoEditalComponent } from './anexo-edital/anexo-edital.component';
import { AnexosDoEditalComponent } from './anexos-do-edital/anexos-do-edital.component';
import { ListaDeAnexosDoRascunho } from './anexos-do-edital/lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './anexos-do-edital/alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './anexos-do-edital/troca-de-ordem-dos-anexos.service';
import { NumeracaoDasRespostasRecusadas } from './recusas/numeracao-das-respostas-recusadas';
import { EnvioDoEdital } from './envio-do-edital.service';
import { GravacaoDoProcesso } from './gravacao/gravacao-do-processo';
import { LeituraDoAtoPublicado } from './leitura-do-ato-publicado';

@Component({
  imports: [AnexoEditalComponent, AnexosDoEditalComponent],
  template: '<sel-anexo-edital /><sel-anexos-do-edital />',
})
class TelaDeConsulta {}

const rota = (id: string, recurso: string) =>
  `${BASE}/api/selecao/processos-seletivos/${id}/${recurso}`;

describe('Leitura do ato publicado', () => {
  let controller: HttpTestingController;
  let store: ProcessoSeletivoStore;
  let leitura: LeituraDoAtoPublicado;
  let fixture: ReturnType<typeof TestBed.createComponent<TelaDeConsulta>>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TelaDeConsulta],
      providers: [
        ProcessoSeletivoStore,
        LeituraDoAtoPublicado,
        EnvioDoEdital,
        GravacaoDoProcesso,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        NumeracaoDasRespostasRecusadas,
        TrocaDeOrdemDosAnexos,
        { provide: PermissoesService, useValue: { tem: () => true } },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();
    controller = TestBed.inject(HttpTestingController);
    store = TestBed.inject(ProcessoSeletivoStore);
    leitura = TestBed.inject(LeituraDoAtoPublicado);
    fixture = TestBed.createComponent(TelaDeConsulta);
    store.processoSeletivoId.set(PROCESSO_ID);
    store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO },
    } as never);
  });

  afterEach(() => controller.verify());

  async function responderVersao(id = PROCESSO_ID): Promise<void> {
    controller.expectOne(rota(id, 'snapshot-vigente')).flush(SNAPSHOT_DTO);
    await tick();
  }

  async function responderAto(id = PROCESSO_ID): Promise<void> {
    controller.expectOne(rota(id, 'atos')).flush([ATO_DO_PROCESSO]);
    await tick();
    fixture.detectChanges();
  }

  it('não requisita o ato quando a publicação não foi confirmada', () => {
    store.publicacaoNaoConfirmada.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain(
      'A publicação ainda não pôde ser confirmada',
    );
    controller.expectNone(rota(PROCESSO_ID, 'snapshot-vigente'));
    controller.expectNone(rota(PROCESSO_ID, 'atos'));
  });

  it.each([403, 500])('recupera a leitura após falha %i', async (status) => {
    fixture.detectChanges();
    const recusa = problema(status, 'erro', 'Falha');
    controller.expectOne(rota(PROCESSO_ID, 'snapshot-vigente')).flush(recusa.body, recusa.opts);
    await tick();
    fixture.detectChanges();
    expect(leitura.estado()?.estado).toBe('falha');
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum edital anexado');
    expect(leitura.tentarDeNovo()).toBe(true);
    await responderVersao();
    await responderAto();
    expect(fixture.nativeElement.textContent).toContain('edital.pdf');
  });

  it('considera falha quando o ato da versão não está na resposta', async () => {
    fixture.detectChanges();
    await responderVersao();
    controller.expectOne(rota(PROCESSO_ID, 'atos')).flush([]);
    await tick();
    expect(leitura.estado()?.estado).toBe('falha');
  });

  it('trocar o processo durante a nova tentativa recomeça o acompanhamento', async () => {
    fixture.detectChanges();
    const recusa = problema(500, 'erro', 'Falha');
    controller.expectOne(rota(PROCESSO_ID, 'snapshot-vigente')).flush(recusa.body, recusa.opts);
    await tick();
    fixture.detectChanges();
    expect(leitura.estado()?.estado).toBe('falha');

    leitura.acompanhamento.tentar();
    const pendente = controller.expectOne(rota(PROCESSO_ID, 'snapshot-vigente'));
    fixture.detectChanges();
    expect(leitura.acompanhamento.fase()).toBe('tentando');
    store.processoSeletivoId.set('outro');
    fixture.detectChanges();
    await tick();
    controller.expectOne(rota('outro', 'snapshot-vigente')).flush(recusa.body, recusa.opts);
    await tick();
    fixture.detectChanges();
    pendente.flush(SNAPSHOT_DTO);

    expect(leitura.estado()?.estado).toBe('falha');
    expect(fixture.nativeElement.textContent).not.toContain('também falhou');
    expect(leitura.acompanhamento.fase()).toBe('inicial');
  });

  it('descarta a resposta atrasada do processo anterior', async () => {
    fixture.detectChanges();
    const anterior = controller.expectOne(rota(PROCESSO_ID, 'snapshot-vigente'));
    store.processoSeletivoId.set('outro');
    fixture.detectChanges();
    await responderVersao('outro');
    await responderAto('outro');
    anterior.flush(SNAPSHOT_DTO);
    await tick();
    controller.expectNone(rota(PROCESSO_ID, 'atos'));
    expect(leitura.estado()?.estado).toBe('lido');
  });

  it('descarta a versão recebida após a destruição do injetor', async () => {
    fixture.detectChanges();
    const versao = controller.expectOne(rota(PROCESSO_ID, 'snapshot-vigente'));
    TestBed.resetTestingModule();
    versao.flush(SNAPSHOT_DTO);
    await tick();
    controller.expectNone(rota(PROCESSO_ID, 'atos'));
    expect(leitura.estado()?.estado).toBe('lendo');
  });

  it.each(['nomeArquivo', 'documentoAPublicarId'] as const)(
    'permite tentar novamente quando %s está vazio ou ausente',
    async (campo) => {
      for (const valor of ['', undefined]) {
        fixture.detectChanges();
        await responderVersao();
        const documentoPrincipal = { ...ATO_DO_PROCESSO.documentoPrincipal, [campo]: valor };
        controller
          .expectOne(rota(PROCESSO_ID, 'atos'))
          .flush([{ ...ATO_DO_PROCESSO, documentoPrincipal }]);
        await tick();
        expect(leitura.estado()?.estado).toBe('falha');
        expect(leitura.tentarDeNovo()).toBe(true);
        await responderVersao();
        await responderAto();
        expect(leitura.estado()?.estado).toBe('lido');
        if (valor === '') expect(leitura.tentarDeNovo()).toBe(true);
      }
    },
  );

  it('permite tentar novamente quando o ato não contém anexos', async () => {
    fixture.detectChanges();
    await responderVersao();
    const atoIncompleto = { ...ATO_DO_PROCESSO, anexos: undefined };
    controller.expectOne(rota(PROCESSO_ID, 'atos')).flush([atoIncompleto]);
    await tick();
    fixture.detectChanges();
    expect(leitura.estado()?.estado).toBe('falha');
    expect(leitura.tentarDeNovo()).toBe(true);
    await responderVersao();
    await responderAto();
    expect(leitura.estado()?.estado).toBe('lido');
  });

  it('edital e anexos compartilham uma leitura dos atos', async () => {
    fixture.detectChanges();
    await responderVersao();
    controller.expectOne(rota(PROCESSO_ID, 'atos')).flush([
      {
        ...ATO_DO_PROCESSO,
        anexos: [{ ...ATO_DO_PROCESSO.documentoPrincipal, nomeArquivo: 'anexo.pdf' }],
      },
    ]);
    await tick();
    fixture.detectChanges();
    controller.expectNone(rota(PROCESSO_ID, 'atos'));
    expect(fixture.nativeElement.textContent).toContain('edital.pdf');
    expect(fixture.nativeElement.textContent).toContain('anexo.pdf');
  });

  it('não informa ausência de edital enquanto a leitura está em andamento', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Lendo o edital publicado');
    for (const seletor of ['sel-anexo-edital p.step-hint', 'sel-anexos-do-edital p.step-hint']) {
      expect(fixture.nativeElement.querySelector(seletor)?.getAttribute('aria-busy')).toBe('true');
    }
    expect(fixture.nativeElement.textContent).not.toContain('Nenhum edital anexado');
    await responderVersao();
    await responderAto();
  });
});

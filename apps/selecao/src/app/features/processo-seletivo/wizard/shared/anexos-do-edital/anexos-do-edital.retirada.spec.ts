import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

const estado = signal<'nao_lida' | 'lendo' | 'falha' | 'lida'>('nao_lida');
const retirar = vi.fn();
const lista = {
  estado,
  ler: vi.fn(),
  reler: vi.fn(),
  enfileirar: vi.fn(),
  podePublicar: () => true,
};
const alteracoes = {
  retiradaConcluida: signal(null),
  anuncio: signal(''),
  avisoDaLista: signal([]),
  recusasPorDocumento: signal(new Map()),
  impedimentos: () => [],
  nomePendente: () => false,
  guardarNomes: vi.fn(),
  retirar,
};

beforeEach(() => {
  estado.set('nao_lida');
  retirar.mockReset();
  TestBed.configureTestingModule({
    imports: [AnexosDoEditalComponent],
    providers: [
      LeituraDoAtoPublicado,
      { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
      ProcessoSeletivoStore,
      provideHttpClient(),
      { provide: PermissoesService, useValue: { tem: () => true } },
      { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
      { provide: ListaDeAnexosDoRascunho, useValue: lista },
      { provide: AlteracoesDaListaDeAnexos, useValue: alteracoes },
    ],
  });
});

describe('retirada na tela', () => {
  it('encaminha ao serviço apenas quando a lista está lida', () => {
    const store = TestBed.inject(ProcessoSeletivoStore);
    store.processoSeletivoId.set('processo');
    store.patchObjectSection('publicacao', {
      anexos: [{ id: 'a', nome: 'a', nomeArquivo: 'a.pdf', fase: 'confirmado', progress: 100 }],
    });
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    fixture.detectChanges();
    fixture.componentInstance.retirar('a');
    expect(retirar).not.toHaveBeenCalled();
    estado.set('lida');
    fixture.detectChanges();
    fixture.componentInstance.retirar('a');
    expect(retirar).toHaveBeenCalledWith('a');
  });
});

import { AnuncioDaConclusao } from '@uniplus/shared-ui/components';
import {
  DocumentosEAtosDoProcessoApi,
  StatusArquivoEnviadoCodigo,
  type AnexoDoEditalDto,
} from '@uniplus/shared-data/selecao';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { of, throwError } from 'rxjs';

const anexo: AnexoDoEditalDto = {
  documentoId: 'documento',
  nome: 'Anexo',
  nomeArquivo: 'anexo.pdf',
  ordem: 1,
  formato: { codigo: 'PDF' as AnexoDoEditalDto['formato']['codigo'], rotulo: 'PDF' },
  situacao: { codigo: StatusArquivoEnviadoCodigo.CONFIRMADO, rotulo: 'Confirmado' },
};
const api = {
  listarAnexosDoEdital: vi.fn(),
  listarDocumentosAPublicar: vi.fn(),
  removerDocumentoAPublicar: vi.fn(),
};
const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

async function montarRetirada() {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  await tick();
  fixture.detectChanges();
  return { fixture, store, host: fixture.nativeElement as HTMLElement };
}

describe('retirada guardada no servidor', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    vi.resetAllMocks();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [anexo] }));
    api.listarDocumentosAPublicar.mockReturnValue(of({ ok: true, data: [] }));
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(),
        { provide: DocumentosEAtosDoProcessoApi, useValue: api },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
  });

  it('retira, anuncia e não devolve o item depois de reler', async () => {
    const c = await montarRetirada();
    const anunciar = vi.spyOn(TestBed.inject(AnuncioDaConclusao), 'anunciar');
    api.removerDocumentoAPublicar.mockReturnValue(of({ ok: true, status: 204, data: undefined }));
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: [] }));
    const remover = c.host.querySelector<HTMLButtonElement>(
      'button[aria-label^="Remover anexo.pdf"]',
    );
    expect(remover).not.toBeNull();
    remover?.focus();
    remover?.click();
    await tick();
    c.fixture.detectChanges();
    await tick();
    c.fixture.detectChanges();
    expect(document.activeElement).toBe(c.host.querySelector('.uni-uploader__drop'));
    expect(api.removerDocumentoAPublicar).toHaveBeenCalledWith('processo', 'documento');
    expect(c.store.draft().publicacao.anexos).toEqual([]);
    expect(anunciar).toHaveBeenCalledWith('Anexo Anexo retirado.');
    expect(c.host.textContent).toContain('Nenhum anexo no edital.');
  });

  it.each([404, 409, 422])('mantém o item e mostra aviso na falha %i', async (status) => {
    api.removerDocumentoAPublicar.mockReturnValue(
      of({
        ok: false,
        status,
        problem: {
          status,
          title: `Falha ${status}`,
          code: 'falha',
          type: '',
          traceId: '',
          errors: [],
        },
      }),
    );
    const c = await montarRetirada();
    c.fixture.componentInstance.retirar('documento');
    await tick();
    c.fixture.detectChanges();
    expect(c.store.draft().publicacao.anexos).toHaveLength(1);
    expect(c.host.textContent).toContain(`Falha ${status}`);
    expect(api.listarAnexosDoEdital).toHaveBeenCalledTimes(2);
  });

  it('mantém o item após falha de rede', async () => {
    api.removerDocumentoAPublicar.mockReturnValue(throwError(() => new Error('rede')));
    const c = await montarRetirada();
    c.fixture.componentInstance.retirar('documento');
    await tick();
    c.fixture.detectChanges();
    expect(c.store.draft().publicacao.anexos).toHaveLength(1);
    expect(c.host.querySelector('[role="alert"]')).not.toBeNull();
    expect(api.listarAnexosDoEdital).toHaveBeenCalledTimes(2);
  });
});

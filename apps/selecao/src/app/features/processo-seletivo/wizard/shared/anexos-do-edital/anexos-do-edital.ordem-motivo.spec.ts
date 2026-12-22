import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from '../motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { IDS_DO_MOTIVO_DOS_ANEXOS } from './motivo-do-bloqueio-dos-anexos';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

const idDaTroca = 'anexos-edital-troca-de-ordem';
const anexos = [
  anexoDoServidor('a', 'Primeiro.pdf', 1),
  anexoDoServidor('b', 'Meio.pdf', 2),
  anexoDoServidor('c', 'Último.pdf', 3),
];
const api = {
  listarAnexosDoEdital: vi.fn(),
  definirAnexosDoEdital: vi.fn(),
};

describe('motivos da indisponibilidade da ordem dos anexos', () => {
  let host: HTMLElement;
  let detectar: () => void;
  let store: ProcessoSeletivoStore;
  let troca: TrocaDeOrdemDosAnexos;

  function botao(acao: 'subir' | 'descer', anexo = 'b'): HTMLButtonElement {
    const encontrado = host.querySelector<HTMLButtonElement>(`#anexo-${acao}-${anexo}`);
    if (!encontrado) throw new Error(`Botão não encontrado: ${acao} ${anexo}`);
    return encontrado;
  }

  function iniciarTroca(): void {
    void troca.mover('a', 1);
    detectar();
  }

  function conferirMotivoDoMeio(id: string): void {
    for (const acao of ['subir', 'descer'] as const) {
      expect(botao(acao).getAttribute('aria-disabled')).toBe('true');
      expect(botao(acao).getAttribute('aria-describedby')).toBe(id);
    }
  }

  beforeEach(async () => {
    vi.resetAllMocks();
    api.listarAnexosDoEdital.mockReturnValue(of({ ok: true, data: anexos }));
    api.definirAnexosDoEdital.mockReturnValue(new Subject());
    await TestBed.configureTestingModule({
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
        { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('edicao-parada') },
      ],
    }).compileComponents();
    store = TestBed.inject(ProcessoSeletivoStore);
    troca = TestBed.inject(TrocaDeOrdemDosAnexos);
    store.processoSeletivoId.set('processo');
    store.passoAtual.set(store.totalDePassos - 1);
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    host = fixture.nativeElement as HTMLElement;
    const aviso = document.createElement('p');
    aviso.id = 'edicao-parada';
    aviso.textContent = 'Aguarde a ação terminar.';
    host.appendChild(aviso);
    detectar = () => fixture.detectChanges();
    detectar();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    detectar();
  });

  it('explica o bloqueio da lista nos dois botões do anexo do meio', () => {
    store.salvando.set(true);
    detectar();
    expect(host.querySelector('#edicao-parada')).not.toBeNull();
    conferirMotivoDoMeio('edicao-parada');
  });

  it('explica a troca em andamento uma única vez para toda a lista', () => {
    iniciarTroca();
    expect(Reflect.get(IDS_DO_MOTIVO_DOS_ANEXOS, 'troca')).toBe(idDaTroca);
    conferirMotivoDoMeio(idDaTroca);
    const motivos = host.querySelectorAll(`#${idDaTroca}`);
    expect(motivos).toHaveLength(1);
    expect(motivos[0].textContent?.trim()).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
    expect(motivos[0].closest('.sr-only')).not.toBeNull();
  });

  it('explica que não se pode subir o primeiro anexo', () => {
    const id = 'anexo-subir-a-motivo';
    expect(botao('subir', 'a').getAttribute('aria-describedby')).toBe(id);
    expect(host.querySelector(`#${id}`)?.textContent?.trim()).toBe(
      'Indisponível: é o primeiro anexo.',
    );
    expect(botao('descer', 'a').getAttribute('aria-describedby')).not.toBe(id);
  });

  it('explica que não se pode descer o último anexo', () => {
    const id = 'anexo-descer-c-motivo';
    expect(botao('descer', 'c').getAttribute('aria-describedby')).toBe(id);
    expect(host.querySelector(`#${id}`)?.textContent?.trim()).toBe(
      'Indisponível: é o último anexo.',
    );
    expect(botao('subir', 'c').getAttribute('aria-describedby')).not.toBe(id);
  });

  it('não anuncia o último anexo quando a posição é desconhecida', () => {
    vi.spyOn(troca, 'posicaoDoAnexo').mockReturnValue(null);
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    host = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    expect(botao('descer').getAttribute('aria-describedby')).toBeNull();
    expect(host.querySelector('#anexo-descer-b-motivo')).toBeNull();
  });

  it('prioriza o bloqueio da lista sobre a troca', () => {
    iniciarTroca();
    store.salvando.set(true);
    detectar();
    conferirMotivoDoMeio('edicao-parada');
  });

  it('prioriza a troca sobre a posição inicial', () => {
    iniciarTroca();
    expect(botao('subir', 'a').getAttribute('aria-describedby')).toBe(idDaTroca);
  });

  it('não descreve indisponibilidade quando o anexo do meio pode mover', () => {
    for (const acao of ['subir', 'descer'] as const) {
      expect(botao(acao).hasAttribute('aria-disabled')).toBe(false);
      expect(botao(acao).hasAttribute('aria-describedby')).toBe(false);
    }
    expect(host.querySelector(`#${idDaTroca}`)).toBeNull();
  });

  it('não troca a ordem ao acionar um botão indisponível', () => {
    store.salvando.set(true);
    detectar();
    const mover = vi.spyOn(troca, 'mover');
    botao('subir').click();
    botao('descer').click();
    expect(mover).not.toHaveBeenCalled();
    expect(api.definirAnexosDoEdital).not.toHaveBeenCalled();
  });
});

import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import {
  motivoDoBloqueioDosAnexos,
  IDS_DO_MOTIVO_DOS_ANEXOS,
} from './motivo-do-bloqueio-dos-anexos';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

describe('Motivo do bloqueio dos anexos do edital', () => {
  const estado = signal<'nao_lida' | 'lendo' | 'falha' | 'lida'>('lida');
  const permissao = signal(true);
  let store: ProcessoSeletivoStore;
  let host: HTMLElement;
  let detectar: () => void;
  let alteracoes: AlteracoesDaListaDeAnexos;

  function elemento<T extends Element>(seletor: string): T {
    const encontrado = host.querySelector<T>(seletor);
    if (!encontrado) throw new Error(`Elemento não encontrado: ${seletor}`);
    return encontrado;
  }

  beforeEach(async () => {
    estado.set('lida');
    permissao.set(true);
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
        { provide: PermissoesService, useValue: { tem: () => permissao() } },
        { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('edicao-parada') },
        { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();
    store = TestBed.inject(ProcessoSeletivoStore);
    const lista = TestBed.inject(ListaDeAnexosDoRascunho);
    Object.defineProperty(lista, 'estado', { value: estado });
    Object.defineProperty(lista, 'erro', { value: signal('Não foi possível ler os anexos.') });
    alteracoes = TestBed.inject(AlteracoesDaListaDeAnexos);
    const recebido = anexoDoServidor('documento', 'arquivo.pdf', 1);
    store.processoSeletivoId.set('processo');
    store.patchObjectSection('publicacao', {
      anexos: [
        {
          id: 'anexo',
          documentoAPublicarId: 'documento',
          nomeArquivo: recebido.nomeArquivo,
          nome: 'Nome pendente',
          fase: 'confirmado',
          progress: 100,
          noServidor: {
            nome: recebido.nome,
            formato: recebido.formato,
            situacao: recebido.situacao,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(AnexosDoEditalComponent);
    host = fixture.nativeElement as HTMLElement;
    const aviso = document.createElement('p');
    aviso.id = 'edicao-parada';
    aviso.textContent = 'Aguarde a ação terminar.';
    host.appendChild(aviso);
    detectar = () => fixture.detectChanges();
  });

  function conferir(id: string): void {
    detectar();
    const zona = elemento<HTMLButtonElement>('.uni-uploader__drop');
    const envio = elemento<HTMLInputElement>('input[type=file]');
    const botao = elemento<HTMLButtonElement>('#guardar-nomes-anexos');
    const campo = elemento<HTMLInputElement>('#anexo-nome-anexo');
    expect(zona.disabled).toBe(true);
    expect(zona.getAttribute('aria-describedby')?.split(' ')).toContain(id);
    expect(envio.getAttribute('aria-describedby')?.split(' ')).toContain(id);
    expect(host.querySelector(`#${id}`)?.textContent?.trim()).toBeTruthy();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.disabled).toBe(false);
    expect(botao.getAttribute('aria-describedby')).toBe(id);
    const gravar = vi.spyOn(alteracoes, 'guardarNomes');
    botao.click();
    expect(gravar).not.toHaveBeenCalled();
    expect(campo.readOnly).toBe(true);
    expect(campo.getAttribute('aria-disabled')).toBe('true');
    expect(campo.disabled).toBe(false);
    expect(campo.getAttribute('aria-describedby')?.split(' ')).toEqual(
      expect.arrayContaining(['anexo-nome-dica-anexo', id]),
    );
    campo.value = 'Outro nome';
    campo.dispatchEvent(new Event('input'));
    expect(store.draft().publicacao.anexos[0].nome).toBe('Nome pendente');
  }

  it('explica a ausência do processo', () => {
    store.processoSeletivoId.set(null);
    conferir(IDS_DO_MOTIVO_DOS_ANEXOS.semProcesso);
  });
  it('explica a edição parada', () => {
    store.salvando.set(true);
    conferir('edicao-parada');
  });
  it.each(['nao_lida', 'lendo'] as const)('explica a leitura no estado %s', (valor) => {
    estado.set(valor);
    conferir(IDS_DO_MOTIVO_DOS_ANEXOS.lendo);
  });
  it('explica a falha de leitura', () => {
    estado.set('falha');
    conferir(IDS_DO_MOTIVO_DOS_ANEXOS.falha);
  });
  it('prioriza a ausência do processo sobre a edição parada', () => {
    store.processoSeletivoId.set(null);
    store.salvando.set(true);
    conferir(IDS_DO_MOTIVO_DOS_ANEXOS.semProcesso);
  });
  function liberarEdicao(): void {
    store.salvando.set(true);
    detectar();
    store.salvando.set(false);
    detectar();
  }
  it('remove o bloqueio do envio', () => {
    liberarEdicao();
    const zona = elemento<HTMLButtonElement>('.uni-uploader__drop');
    const envio = elemento<HTMLInputElement>('input[type=file]');
    expect(zona.disabled).toBe(false);
    expect(zona.getAttribute('aria-describedby')).toBe('anexos-edital-titulo anexos-edital-dica');
    expect(envio.getAttribute('aria-describedby')).toBe(zona.getAttribute('aria-describedby'));
  });
  it('remove o bloqueio de guardar nomes', () => {
    liberarEdicao();
    const botao = elemento<HTMLButtonElement>('#guardar-nomes-anexos');
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
  });
  it('remove o bloqueio do campo de nome', () => {
    liberarEdicao();
    const campo = elemento<HTMLInputElement>('#anexo-nome-anexo');
    expect(campo.readOnly).toBe(false);
    expect(campo.hasAttribute('aria-disabled')).toBe(false);
    expect(campo.getAttribute('aria-describedby')).toBe('anexo-nome-dica-anexo');
  });
  it('mantém o envio desabilitado sem permissão', () => {
    permissao.set(false);
    detectar();
    expect(host.querySelector<HTMLButtonElement>('.uni-uploader__drop')?.disabled).toBe(true);
  });
  it('não repete ids na página', () => {
    estado.set('falha');
    detectar();
    const ids = Array.from(host.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('omite o motivo em consulta e o informa fora dela', () => {
    const lista = TestBed.inject(ListaDeAnexosDoRascunho);
    const bloqueio = TestBed.runInInjectionContext(() => motivoDoBloqueioDosAnexos(store, lista));
    store.salvando.set(true);
    expect(bloqueio.motivo()).toBe('edicao-parada');
    store.publicacaoNaoConfirmada.set(true);
    expect(bloqueio.motivo()).toBeNull();
  });
});

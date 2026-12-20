import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { motivoDoBloqueioDoEdital } from './motivo-do-bloqueio-do-edital';
import { AnexoEditalComponent } from './anexo-edital.component';
import { configurarAnexoEdital, DOIS_DOCUMENTOS_CONFIRMADOS } from './anexo-edital.testing';
import {
  ENVIO_EM_ANDAMENTO,
  EDITAL_JA_ANEXADO,
  CONFIRMACAO_SEM_RESPOSTA,
} from './textos-do-envio-do-edital';

describe('Motivo do bloqueio do edital', () => {
  let store: ProcessoSeletivoStore;
  let host: HTMLElement;
  let detectar: () => void;

  beforeEach(async () => {
    await configurarAnexoEdital();
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('edicao-parada'),
    });
    const fixture = TestBed.createComponent(AnexoEditalComponent);
    store = TestBed.inject(ProcessoSeletivoStore);
    host = fixture.nativeElement as HTMLElement;
    const aviso = document.createElement('p');
    aviso.id = 'edicao-parada';
    aviso.textContent = 'Aguarde a ação terminar.';
    host.appendChild(aviso);
    detectar = () => fixture.detectChanges();
  });

  function conferir(texto: string): void {
    detectar();
    const zona = host.querySelector<HTMLButtonElement>('.uni-uploader__drop');
    const campo = host.querySelector<HTMLInputElement>('input[type=file]');
    if (!zona || !campo) throw new Error('Campo de envio ausente');
    const ids = (zona.getAttribute('aria-describedby') ?? '').split(' ');
    expect(zona.disabled).toBe(true);
    expect(ids).toContain('anexo-edital-upload-titulo');
    expect(campo.getAttribute('aria-describedby')).toBe(zona.getAttribute('aria-describedby'));
    expect(ids.some((id) => host.querySelector(`#${id}`)?.textContent?.includes(texto))).toBe(true);
  }

  function anexo(fase: 'iniciando' | 'confirmado' | 'erro', confirmacaoIndefinida = false): void {
    store.patchObjectSection('identificacao', {
      uploads: [
        {
          id: 'arquivo',
          name: 'edital.pdf',
          extension: 'pdf',
          progress: 0,
          fase,
          confirmacaoIndefinida,
        },
      ],
    });
  }

  it('explica o envio em andamento', () => {
    anexo('iniciando');
    conferir(ENVIO_EM_ANDAMENTO);
  });
  it('explica o edital confirmado', () => {
    anexo('confirmado');
    conferir(EDITAL_JA_ANEXADO);
  });
  it('explica a confirmação sem resposta', () => {
    anexo('erro', true);
    conferir(CONFIRMACAO_SEM_RESPOSTA);
  });
  it('aponta o aviso da edição parada', () => {
    store.salvando.set(true);
    conferir('Aguarde a ação terminar.');
  });
  it('aponta a escolha entre confirmados', () => {
    store.documentosParaEscolha.set(DOIS_DOCUMENTOS_CONFIRMADOS);
    conferir('Este processo tem mais de um documento');
  });
  it('aponta o aviso de documentos', () => {
    store.avisoDocumentos.set('Não foi possível ler os documentos.');
    conferir('Não foi possível ler os documentos.');
  });
  it('prioriza o envio em andamento', () => {
    anexo('iniciando', true);
    store.avisoDocumentos.set('Aviso');
    conferir(ENVIO_EM_ANDAMENTO);
  });
  it('remove a ligação ao motivo quando deixa de haver bloqueio', () => {
    store.avisoDocumentos.set('Aviso');
    detectar();
    store.avisoDocumentos.set(null);
    detectar();
    for (const elemento of host.querySelectorAll('.uni-uploader__drop, input[type=file]')) {
      expect(elemento.getAttribute('aria-describedby')).toBe('anexo-edital-upload-titulo');
    }
  });
  it('não repete ids na página', () => {
    store.documentosParaEscolha.set(DOIS_DOCUMENTOS_CONFIRMADOS);
    store.avisoDocumentos.set('Aviso');
    detectar();
    const ids = Array.from(host.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('omite o motivo em consulta e o informa fora dela', () => {
    const bloqueio = TestBed.runInInjectionContext(() =>
      motivoDoBloqueioDoEdital(store, signal(undefined)),
    );
    store.salvando.set(true);
    expect(bloqueio.motivo()).toBe('edicao-parada');
    store.publicacaoNaoConfirmada.set(true);
    expect(bloqueio.motivo()).toBeNull();
  });
});

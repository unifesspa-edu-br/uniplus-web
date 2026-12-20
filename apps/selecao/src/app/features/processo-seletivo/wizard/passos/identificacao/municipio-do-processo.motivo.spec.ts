import { provideHttpClient } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { MunicipioDoProcessoComponent } from './municipio-do-processo.component';
import { GravacaoDaIdentificacao } from './servicos/gravacao-da-identificacao.service';
import { GravacaoDoMunicipio } from './servicos/gravacao-do-municipio.service';

const localidade = { codigoIbge: '1504208', nome: 'Marabá', uf: 'PA' };

const providers = [
  ProcessoSeletivoStore,
  CadastroInicial,
  GravacaoDoProcesso,
  GravacaoDoMunicipio,
  GravacaoDaIdentificacao,
  provideHttpClient(),
  { provide: SELECAO_BASE_PATH, useValue: 'http://localhost:5000' },
  { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-da-pagina') },
];

describe('Motivo da indisponibilidade da troca de município', () => {
  let store: ProcessoSeletivoStore;
  let detectar: () => void;
  let botao: HTMLButtonElement;
  let host: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MunicipioDoProcessoComponent],
      providers,
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    store.patchObjectSection('identificacao', { localidade });
    const fixture = TestBed.createComponent(MunicipioDoProcessoComponent);
    fixture.componentRef.setInput('invalido', false);
    detectar = () => fixture.detectChanges();
    detectar();
    host = fixture.nativeElement as HTMLElement;
    document.body.append(host);
    botao = host.querySelector('button') as HTMLButtonElement;
  });
  afterEach(() => host.remove());

  const estados = ['salvando', 'criacaoIndefinida', 'releituraPendente'] as const;
  it.each(estados)('%s mantém botão no Tab e descreve o motivo', (estado) => {
    store[estado].set(true);
    detectar();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')?.split(' ')[0]).toBe('motivo-da-pagina');
    expect(botao.disabled).toBe(false);
    expect(botao.tabIndex).toBeGreaterThanOrEqual(0);
  });

  it.each(estados)('%s impede troca e preserva foco no botão', (estado) => {
    store[estado].set(true);
    detectar();
    const troca = vi.spyOn(store, 'patchObjectSection');
    botao.focus();
    botao.click();
    expect(troca).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(botao);
  });

  it.each(estados)('%s libera a troca após retirar o motivo', (estado) => {
    store[estado].set(true);
    detectar();
    expect(botao.getAttribute('aria-describedby')).toContain('motivo-da-pagina');
    store[estado].set(false);
    detectar();
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    expect(botao.getAttribute('aria-describedby')).toBeNull();
    botao.click();
    expect(store.draft().identificacao.localidade).toBeNull();
  });
});

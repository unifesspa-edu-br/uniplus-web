import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ID_DO_AVISO_JA_CRIADO, TipoProcessoPassoComponent } from './tipo-processo.component';

describe('Motivo do tipo do processo', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TipoProcessoPassoComponent],
      providers: [
        ProcessoSeletivoStore,
        {
          provide: TiposProcessoApi,
          useValue: {
            listar: () =>
              of(
                apiOk(
                  [{ id: 'tipo', codigo: 'T', nome: 'Tipo', ativo: true }],
                  200,
                  new HttpHeaders(),
                ),
              ),
          },
        },
      ],
    }).compileComponents();
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
  });
  function montar() {
    const fixture = TestBed.createComponent(TipoProcessoPassoComponent);
    return {
      fixture,
      store: fixture.componentInstance.store,
      host: fixture.nativeElement as HTMLElement,
    };
  }
  function descricao(host: HTMLElement) {
    return host.querySelector('fieldset')?.getAttribute('aria-describedby');
  }
  it('aponta o aviso de processo criado', () => {
    const { fixture, store, host } = montar();
    store.processoSeletivoId.set('id');
    fixture.detectChanges();
    expect(descricao(host)).toBe(ID_DO_AVISO_JA_CRIADO);
  });
  it('aponta o motivo da página quando a criação fica sem resposta', () => {
    const { fixture, store, host } = montar();
    store.criacaoIndefinida.set(true);
    fixture.detectChanges();
    expect(descricao(host)).toBe('motivo-da-pagina');
    expect(host.querySelector(`#${ID_DO_AVISO_JA_CRIADO}`)).toBeNull();
  });
  it('aponta o motivo da página enquanto salva', () => {
    const { fixture, store, host } = montar();
    store.salvando.set(true);
    fixture.detectChanges();
    expect(descricao(host)).toBe('motivo-da-pagina');
    expect(host.querySelector(`#${ID_DO_AVISO_JA_CRIADO}`)).toBeNull();
  });
  it('prioriza o aviso de criado quando também está salvando', () => {
    const { fixture, store, host } = montar();
    store.processoSeletivoId.set('id');
    store.salvando.set(true);
    fixture.detectChanges();
    expect(descricao(host)).toBe(ID_DO_AVISO_JA_CRIADO);
    expect(host.querySelector(`#${ID_DO_AVISO_JA_CRIADO}`)).not.toBeNull();
  });
  it('remove o motivo e o aviso ao liberar o grupo', () => {
    const { fixture, store, host } = montar();
    store.processoSeletivoId.set('id');
    fixture.detectChanges();
    expect(descricao(host)).toBe(ID_DO_AVISO_JA_CRIADO);
    store.processoSeletivoId.set(null);
    fixture.detectChanges();
    expect(descricao(host)).toBeNull();
    expect(host.querySelector(`#${ID_DO_AVISO_JA_CRIADO}`)).toBeNull();
  });
  it('retira o grupo descrito ao entrar em consulta', () => {
    const { fixture, store, host } = montar();
    store.salvando.set(true);
    fixture.detectChanges();
    expect(descricao(host)).toBe('motivo-da-pagina');
    store.remoteSnapshot.set({
      situacao: { codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO, rotulo: 'Publicado' },
    } as never);
    fixture.detectChanges();
    expect(host.querySelector('fieldset')).toBeNull();
  });
});

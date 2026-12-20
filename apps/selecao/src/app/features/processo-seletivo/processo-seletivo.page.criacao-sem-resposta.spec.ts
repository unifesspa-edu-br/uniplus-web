import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from '@angular/router';
import { HttpHeaders } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { apiOk } from '@uniplus/shared-core/http';
import { TiposProcessoApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import axe from 'axe-core';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';
import { IDS_DO_MOTIVO_DA_EDICAO } from './editor/motivos-da-edicao-do-processo';
import {
  configurarPagina,
  elementoDoMotivo,
  idsRepetidos,
  montarPagina,
} from './processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './wizard/shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';

describe('Criação sem resposta', () => {
  beforeEach(async () => {
    await configurarPagina();
    TestBed.overrideProvider(TiposProcessoApi, {
      useValue: {
        listar: () =>
          of(
            apiOk([{ id: 'tipo', codigo: 'T', nome: 'Tipo', ativo: true }], 200, new HttpHeaders()),
          ),
      },
    });
  });

  function criarSituacao() {
    const montagem = montarPagina();
    montagem.store.criacaoIndefinida.set(true);
    montagem.fixture.detectChanges();
    return montagem;
  }

  function verificarDescricoes(pagina: HTMLElement, id: string) {
    expect(pagina.querySelector(`#${id}`)).not.toBeNull();
    expect(pagina.querySelector('#f-nome')?.getAttribute('aria-describedby')).toContain(id);
    expect(
      pagina.querySelector('sel-step-tipo-processo fieldset')?.getAttribute('aria-describedby'),
    ).toContain(id);
  }

  it('mostra o aviso existente para a criação sem resposta', () => {
    const montagem = criarSituacao();
    verificarDescricoes(
      montagem.fixture.nativeElement,
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
    const aviso = elementoDoMotivo(
      montagem.fixture.nativeElement,
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
    expect(aviso).not.toBeNull();
    expect(aviso?.closest('[hidden]')).toBeNull();
    expect(aviso?.textContent).toContain('Não foi possível confirmar se a gravação foi registrada');
  });

  it('fornece o id do aviso como motivo atual', () => {
    const montagem = criarSituacao();
    const motivo = montagem.fixture.debugElement.injector.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
    verificarDescricoes(
      montagem.fixture.nativeElement,
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
    expect(motivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
  });

  it('oculta o aviso e prioriza a ação durante a repetição', () => {
    const montagem = criarSituacao();
    verificarDescricoes(
      montagem.fixture.nativeElement,
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    const motivo = montagem.fixture.debugElement.injector.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
    expect(
      elementoDoMotivo(montagem.fixture.nativeElement, IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta),
    ).toBeNull();
    expect(motivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
  });

  it('não mostra o aviso após concluir a criação', () => {
    const montagem = criarSituacao();
    verificarDescricoes(
      montagem.fixture.nativeElement,
      IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta,
    );
    montagem.store.criacaoIndefinida.set(false);
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    montagem.store.processoSeletivoId.set('processo-criado');
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    expect(elementoDoMotivo(pagina, IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta)).toBeNull();
    expect(pagina.querySelector('#tipo-processo-aviso-ja-criado')).not.toBeNull();
    expect(pagina.querySelector('#identificacao-aviso-ja-criado')).not.toBeNull();
  });

  it('descreve os campos com ids únicos e sem avisos de criação concluída', () => {
    const montagem = criarSituacao();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    verificarDescricoes(pagina, IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    expect(pagina.querySelector('#tipo-processo-aviso-ja-criado')).toBeNull();
    expect(pagina.querySelector('#identificacao-aviso-ja-criado')).toBeNull();
    expect(idsRepetidos(pagina)).toEqual([]);
  });
  it('oferece repetição da criação sem uma repetição de recurso pendente', () => {
    const montagem = criarSituacao();
    montagem.store.passoAtual.set(1);
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    const gravacao = montagem.fixture.debugElement.injector.get(GravacaoDoProcesso);
    expect(pagina.querySelector('.wiz-footer .btn--primary')?.textContent).toContain(
      'Repetir a gravação',
    );
    expect(gravacao.gravacaoSemResposta()).toBeNull();
  });
  function verificarBotoesNoTab(rodape: HTMLElement): void {
    const botoes = [...rodape.querySelectorAll('button')];
    expect(botoes.every((botao) => !botao.disabled && botao.tabIndex >= 0)).toBe(true);
  }

  it.each([false, true])(
    'o rodapé mantém acessibilidade e botões no Tab ao salvar: %s',
    async (salvando) => {
      const montagem = criarSituacao();
      montagem.store.salvando.set(salvando);
      montagem.fixture.detectChanges();
      const pagina = montagem.fixture.nativeElement as HTMLElement;
      document.body.append(pagina);
      const rodape = pagina.querySelector('.wiz-footer') as HTMLElement;
      const resultado = await axe.run(rodape, { rules: { region: { enabled: false } } });
      pagina.remove();
      expect(resultado.violations).toEqual([]);
      verificarBotoesNoTab(rodape);
    },
  );
});

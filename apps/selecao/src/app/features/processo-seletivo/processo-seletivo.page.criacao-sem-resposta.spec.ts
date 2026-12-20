import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from '@angular/router';
import axe from 'axe-core';
import { IDS_DO_MOTIVO_DA_EDICAO } from './editor/motivos-da-edicao-do-processo';
import {
  configurarPagina,
  elementoDoMotivo,
  idsRepetidos,
  montarPagina,
} from './processo-seletivo.page.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './wizard/shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';

describe('Criação sem resposta', () => {
  beforeEach(configurarPagina);

  function criarSituacao() {
    const montagem = montarPagina();
    montagem.store.criacaoIndefinida.set(true);
    montagem.fixture.detectChanges();
    return montagem;
  }

  it('mostra o aviso existente para a criação sem resposta', () => {
    const montagem = criarSituacao();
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
    expect(motivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
  });

  it('oculta o aviso e prioriza a ação durante a repetição', () => {
    const montagem = criarSituacao();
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
    montagem.store.criacaoIndefinida.set(false);
    vi.spyOn(montagem.fixture.debugElement.injector.get(Router), 'navigate').mockResolvedValue(
      true,
    );
    montagem.store.processoSeletivoId.set('processo-criado');
    montagem.fixture.detectChanges();
    expect(
      elementoDoMotivo(montagem.fixture.nativeElement, IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta),
    ).toBeNull();
  });

  it('mantém ids únicos na página com criação sem resposta', () => {
    const montagem = criarSituacao();
    expect(idsRepetidos(montagem.fixture.nativeElement)).toEqual([]);
  });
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
      const botoes = [...rodape.querySelectorAll('button')];
      pagina.remove();
      expect(resultado.violations).toEqual([]);
      expect(botoes.every((botao) => !botao.disabled && botao.tabIndex >= 0)).toBe(true);
    },
  );
});

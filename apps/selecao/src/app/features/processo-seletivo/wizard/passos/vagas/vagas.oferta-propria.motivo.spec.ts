import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configurarPagina,
  montarPagina,
  idsRepetidos,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
import { abrirPasso, criarPassoDeVagas, PassoDeVagas } from './passo-de-vagas.testing';
import {
  ACEITA_AS_OPCOES,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  OUTRA_OFERTA,
  REGRA_PSIQ,
  distribuicao,
} from './vagas.testing';

describe('Motivo na configuração própria', () => {
  let passo: PassoDeVagas;
  let tela: HTMLElement;
  beforeEach(async () => {
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-pagina'),
    });
    passo = await criarPassoDeVagas([ACEITA_AS_OPCOES]);
    abrirPasso(passo, {
      ofertas: OFERTAS,
      modalidades: MODALIDADES,
      regras: (tipo) => (tipo === 'REGRA_DISTRIBUICAO_VAGAS' ? [REGRA_PSIQ] : []),
    });
    passo.store.patchObjectSection('vagas', {
      ofertas: [OFERTA, OUTRA_OFERTA].map((id) => ({
        ...distribuicao(id),
        propria: true,
        regraDistribuicaoCodigo: REGRA_PSIQ.codigo,
        regraDistribuicaoVersao: REGRA_PSIQ.versao,
      })),
    });
    passo.fixture.detectChanges();
    tela = passo.fixture.nativeElement as HTMLElement;
    document.body.appendChild(tela);
    const motivo = document.createElement('p');
    motivo.id = 'motivo-pagina';
    tela.appendChild(motivo);
  });
  afterEach(() => {
    passo.controller.verify();
    tela.remove();
  });
  it('mantém a ação disponível sem impedimento', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    const botao = tela.querySelector<HTMLButtonElement>('sel-oferta-propria button');
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo-pagina');
    passo.store.salvando.set(false);
    passo.fixture.detectChanges();
    expect(botao?.disabled).toBe(false);
    expect(botao?.getAttribute('aria-describedby')).toBeNull();
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    const voltar = vi.spyOn(passo.servicos.estado, 'voltarAoPadrao');
    botao?.click();
    expect(voltar).toHaveBeenCalledOnce();
  });
  it('descreve as modalidades determinadas para cada oferta', () => {
    const grupos = tela.querySelectorAll('sel-oferta-propria fieldset');
    expect(grupos).toHaveLength(2);
    const idsDasDicas: string[] = [];
    for (const grupo of grupos) {
      const dica = grupo.querySelector('[id$="-rol"]');
      expect(dica).not.toBeNull();
      if (dica) idsDasDicas.push(dica.id);
      expect(grupo.getAttribute('aria-describedby')?.split(' ')).toContain(dica?.id);
    }
    expect(new Set(idsDasDicas).size).toBe(2);
  });
  it('descreve e bloqueia as duas ofertas sem tirar o foco do botão', () => {
    passo.store.salvando.set(true);
    passo.fixture.detectChanges();
    const voltar = vi.spyOn(passo.servicos.estado, 'voltarAoPadrao');
    expect(tela.querySelector('#motivo-pagina')).not.toBeNull();
    const secoes = tela.querySelectorAll('sel-oferta-propria section');
    expect(secoes).toHaveLength(2);
    for (const secao of secoes) {
      const botao = secao.querySelector<HTMLButtonElement>('button');
      expect(secao.getAttribute('aria-describedby')).toBe('motivo-pagina');
      expect(botao?.getAttribute('aria-describedby')).toBe(secao.getAttribute('aria-describedby'));
      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      expect(botao?.disabled).toBe(false);
      expect(botao?.tabIndex).toBe(0);
      botao?.focus();
      expect(document.activeElement).toBe(botao);
      for (const campo of secao.querySelectorAll<HTMLInputElement>('input, select'))
        expect(campo.disabled).toBe(true);
      botao?.click();
    }
    expect(voltar).not.toHaveBeenCalled();
    const ids = Array.from(tela.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Motivo da edição na página', () => {
  beforeEach(configurarPagina);
  it('aponta as duas ofertas para o aviso real da página', () => {
    const montagem = montarPagina();
    montagem.store.patchObjectSection('vagas', {
      ofertas: [OFERTA, OUTRA_OFERTA].map((id) => ({ ...distribuicao(id), propria: true })),
    });
    montagem.store.goTo(3);
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    const id = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    expect(pagina.querySelectorAll('[id="' + id + '"]')).toHaveLength(1);
    const secoes = pagina.querySelectorAll('sel-oferta-propria section');
    expect(secoes).toHaveLength(2);
    for (const secao of secoes) {
      expect(secao.getAttribute('aria-describedby')).toBe(id);
      expect(secao.querySelector('button')?.getAttribute('aria-describedby')).toBe(id);
    }
    expect(idsRepetidos(pagina)).toEqual([]);
  });
});

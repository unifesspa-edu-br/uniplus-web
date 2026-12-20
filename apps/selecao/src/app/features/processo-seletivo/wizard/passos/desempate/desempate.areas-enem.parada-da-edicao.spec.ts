import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NEVER } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import {
  montar,
  criterioPorArea,
  acrescentarPelaTela,
  botao,
  conferirERestaurar,
  type Montagem,
} from './desempate.areas-enem.montagem.testing';

let montagem: Montagem;
let aviso: HTMLParagraphElement;
const motivo = signal<string | null>('motivo-da-edicao');

function semResposta(): void {
  const gravacao = TestBed.inject(GravacaoDoProcesso);
  void gravacao.gravarPasso('classificacao', {}, () => NEVER, 'Desempate');
  gravacao.enviando.set(false);
}

const paradas = [
  ['gravação em andamento', () => montagem.store.salvando.set(true)],
  ['gravação sem resposta', semResposta],
  ['releitura pendente', () => montagem.store.releituraPendente.set(true)],
] as const;

describe('Ordem das áreas durante a parada da edição', () => {
  beforeEach(async () => {
    aviso = document.createElement('p');
    aviso.id = 'motivo-da-edicao';
    document.body.appendChild(aviso);
    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, { useValue: motivo });
    motivo.set('motivo-da-edicao');
    montagem = await montar();
    criterioPorArea(montagem);
    acrescentarPelaTela(montagem, 0, 'REDACAO');
    acrescentarPelaTela(montagem, 0, 'MATEMATICA');
  });
  afterEach(() => {
    aviso.remove();
    conferirERestaurar();
  });

  for (const [acao, posicao] of [
    ['subir', 1],
    ['descer', 0],
    ['remover', 0],
  ] as const) {
    it.each(paradas)(`${acao} informa o motivo durante %s`, (_nome, parar) => {
      parar();
      montagem.fixture.detectChanges();
      const controle = botao(montagem, `desemp-area-${acao}-0-${posicao}`);
      expect(controle.disabled).toBe(false);
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.getAttribute('aria-describedby')).toBe(aviso.id);
    });
    it.each(paradas)(`${acao} recusa clique durante %s`, (_nome, parar) => {
      parar();
      montagem.fixture.detectChanges();
      const antes = structuredClone(montagem.store.draft().desempate);
      botao(montagem, `desemp-area-${acao}-0-${posicao}`).dispatchEvent(
        new MouseEvent('click', { bubbles: true }),
      );
      montagem.fixture.detectChanges();
      expect(montagem.store.draft().desempate).toEqual(antes);
    });
    it(`${acao} não descreve motivo nulo durante a parada`, () => {
      motivo.set(null);
      montagem.store.salvando.set(true);
      montagem.fixture.detectChanges();
      const controle = botao(montagem, `desemp-area-${acao}-0-${posicao}`);
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.hasAttribute('aria-describedby')).toBe(false);
    });
  }

  for (const identificador of ['subir-0-0', 'descer-0-1', 'remover-0-0', 'acrescentar-0']) {
    it.each(paradas)(`${identificador} prioriza a parada durante %s`, (_nome, parar) => {
      parar();
      montagem.fixture.detectChanges();
      const controle = botao(montagem, `desemp-area-${identificador}`);
      expect(controle.getAttribute('aria-describedby')).toBe(aviso.id);
    });
  }
});

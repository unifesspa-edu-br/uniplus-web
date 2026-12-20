import { signal } from '@angular/core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { GravacaoDoDesempate } from './gravacao-do-desempate.service';
import { criterio, montarPassoDeDesempate, PassoDeDesempate } from './desempate.component.testing';

const motivo = signal<string | null>('motivo-da-edicao');
let passo: PassoDeDesempate;
let aviso: HTMLParagraphElement;

function elemento(seletor: string): HTMLElement {
  const encontrado = (passo.fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
    seletor,
  );
  if (!encontrado) throw new Error('Elemento ausente: ' + seletor);
  return encontrado;
}

describe('Campos e grupos do desempate', () => {
  beforeEach(async () => {
    motivo.set('motivo-da-edicao');
    aviso = document.createElement('p');
    aviso.id = 'motivo-da-edicao';
    document.body.appendChild(aviso);
    passo = await montarPassoDeDesempate([
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: motivo },
    ]);
    passo.store.patchSection('desempate', [
      criterio({ regraCodigo: 'DESEMPATE_MAIOR_NOTA_ETAPA', etapaRef: 'etapa-1' }),
      criterio({ regraCodigo: 'DESEMPATE_IDOSO', idadeMinima: '60' }),
      criterio({
        regraCodigo: 'DESEMPATE_CONDICAO_SOBRE_DADO',
        dado: 'RENDA_PER_CAPITA',
        operador: 'IGUAL',
        valor: '1',
      }),
    ]);
    vi.spyOn(
      passo.fixture.debugElement.injector.get(GravacaoDoDesempate),
      'recusasDoCriterio',
    ).mockReturnValue(
      new Map([
        ['regra', 'Regra recusada.'],
        ['etapa', 'Etapa recusada.'],
        ['idade', 'Idade recusada.'],
        ['condicao', 'Condição recusada.'],
      ]),
    );
    passo.fixture.detectChanges();
    document.body.appendChild(passo.fixture.nativeElement);
  });
  afterEach(() => {
    aviso.remove();
    passo.fixture.nativeElement.remove();
    passo.controller.verify();
    vi.restoreAllMocks();
  });

  it('preserva as descrições das recusas nos campos desabilitados durante a releitura', () => {
    const seletores = [
      '#desemp-regra-0',
      '#desemp-regra-1',
      '#desemp-regra-2',
      '#desemp-etapa-0',
      '#desemp-idade-1',
      '#desemp-2-dado',
      '#desemp-2-operador',
      '#desemp-2-valor',
    ];
    const campos = seletores.map(elemento);
    const descricoes = campos.map((campo) => campo.getAttribute('aria-describedby'));
    expect(descricoes.slice(0, 5).every(Boolean)).toBe(true);
    expect(descricoes[7]).toBe('desemp-2-erro');
    passo.store.releituraPendente.set(true);
    passo.fixture.detectChanges();
    campos.forEach((campo, indice) => {
      expect(campo.hasAttribute('disabled')).toBe(true);
      expect(campo.getAttribute('aria-describedby')).toBe(descricoes[indice]);
      expect(descricoes[indice] ?? '').not.toContain(aviso.id);
    });
  });

  it('não associa o motivo ao grupo com edição liberada', () => {
    expect(passo.store.aceitaEdicao()).toBe(true);
    const grupo = elemento('sel-criterio-de-desempate[role="group"]');
    expect(grupo.getAttribute('aria-describedby') ?? '').not.toContain(aviso.id);
  });

  it('não associa o motivo ao grupo em consulta mesmo com releitura pendente', () => {
    passo.store.releituraPendente.set(true);
    passo.store.publicacaoNaoConfirmada.set(true);
    passo.fixture.detectChanges();
    expect(passo.store.emConsulta()).toBe(true);
    const grupo = elemento('sel-criterio-de-desempate[role="group"]');
    expect(grupo.getAttribute('aria-describedby') ?? '').not.toContain(aviso.id);
  });

  it.each(['#desemp-subir-0', '#desemp-descer-2'])(
    'mantém lista e foco ao clicar no limite %s',
    (seletor) => {
      const criterios = structuredClone(passo.store.draft().desempate);
      const botao = elemento(seletor);
      botao.focus();
      botao.click();
      passo.fixture.detectChanges();
      expect(passo.store.draft().desempate).toEqual(criterios);
      expect(document.activeElement).toBe(botao);
    },
  );
});

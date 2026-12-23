import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { mockProblemDetails, mockValidationError } from '@uniplus/shared-testing';
import { TEXTO_PADRAO_DA_RESPOSTA_INCERTA } from '../../../envio-de-comando/causas-da-recusa';
import type { RecusaDoComando } from '../../../envio-de-comando/envio-do-comando';
import { RecusaDoCalculoComponent } from './recusa-do-calculo.component';

const ITEM = { processoId: 'processo', produtoId: 'produto' };
const SEM_MODALIDADE = 'uniplus.selecao.classificacao.inscricao_sem_modalidade';
const CONFLITO = 'uniplus.selecao.notas_do_enem.conflito_do_inep_pendente';
const SEM_LISTA = 'uniplus.selecao.classificacao.regra_sem_calculo';

function recusaCom(problema: Parameters<typeof mockProblemDetails>[0]): RecusaDoComando {
  return { problema: mockProblemDetails({ status: 422, ...problema }), incerta: false };
}

function montar(recusa: RecusaDoComando | null) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const tela = TestBed.createComponent(RecusaDoCalculoComponent);
  tela.componentRef.setInput('recusa', recusa);
  tela.componentRef.setInput('item', ITEM);
  tela.detectChanges();
  const elemento = tela.nativeElement as HTMLElement;
  return {
    elemento,
    mensagens: () =>
      [...elemento.querySelectorAll('.field__error > span:first-child')].map((item) =>
        item.textContent?.trim(),
      ),
    atalhos: () =>
      [...elemento.querySelectorAll('a[href^="/processo-seletivo"]')].map((link) => [
        link.textContent?.trim(),
        link.getAttribute('href'),
      ]),
  };
}

describe('RecusaDoCalculoComponent', () => {
  it('mostra as causas na ordem da API e um atalho por causa que tem lista', () => {
    const causas = [
      mockValidationError({ code: CONFLITO, message: 'Há conflito sem decisão.' }),
      mockValidationError({ code: SEM_LISTA, message: 'A regra ainda não tem cálculo.' }),
      mockValidationError({ code: SEM_MODALIDADE, message: 'Há inscrição sem modalidade.' }),
      mockValidationError({ code: SEM_MODALIDADE, message: 'Outra inscrição sem modalidade.' }),
    ];
    const { mensagens, atalhos } = montar(recusaCom({ code: CONFLITO, errors: causas }));

    expect(mensagens()).toEqual(causas.map((causa) => causa.message));
    expect(atalhos()).toEqual([
      [
        'Ver inscrições: Conflito do INEP sem decisão da banca',
        '/processo-seletivo/processo/classificacao/produto/pendencias?causa=CONFLITO_DO_INEP',
      ],
      [
        'Ver inscrições: Inscrição sem modalidade',
        '/processo-seletivo/processo/classificacao/produto/pendencias?causa=SEM_MODALIDADE',
      ],
    ]);
  });

  it('com uma só causa, mostra o detalhe do problema e o atalho dela', () => {
    const { mensagens, atalhos } = montar(
      recusaCom({ code: SEM_MODALIDADE, detail: 'Há inscrição sem modalidade.' }),
    );

    expect(mensagens()).toEqual(['Há inscrição sem modalidade.']);
    expect(atalhos()).toHaveLength(1);
  });

  it('sem resposta do servidor, avisa que não se sabe o resultado e não oferece atalho', () => {
    const { elemento, atalhos } = montar({ problema: null, incerta: true });

    expect(elemento.textContent).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);
    expect(atalhos()).toEqual([]);
  });

  it('sem recusa, não mostra nada', () => {
    expect(montar(null).elemento.textContent?.trim()).toBe('');
  });
});

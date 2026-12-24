import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { mockProblemDetails, mockValidationError } from '@uniplus/shared-testing';
import { TEXTO_PADRAO_DA_RESPOSTA_INCERTA } from '@uniplus/shared-ui/components';
import { apiResultInterceptor, type RecusaDoComando } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { CAUSAS_DO_VOCABULARIO, vocabularioDasCausas } from '../causas-do-vocabulario.testing';
import { BASE } from '../classificacao.testing';
import { RecusaDoCalculoComponent } from './recusa-do-calculo.component';

const ITEM = { processoId: 'processo', produtoId: 'produto' };
const SEM_MODALIDADE = 'uniplus.selecao.classificacao.inscricao_sem_modalidade';
const CONFLITO = 'uniplus.selecao.notas_do_enem.conflito_do_inep_pendente';
const SEM_LISTA = 'uniplus.selecao.classificacao.regra_sem_calculo';

function recusaCom(problema: Parameters<typeof mockProblemDetails>[0]): RecusaDoComando {
  return { problema: mockProblemDetails({ status: 422, ...problema }), incerta: false };
}

const VOCABULARIO_ENTREGUE = { corpo: CAUSAS_DO_VOCABULARIO as object, status: 200 };

async function montar(recusa: RecusaDoComando | null, resposta = VOCABULARIO_ENTREGUE) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: BASE },
    ],
  });
  const tela = TestBed.createComponent(RecusaDoCalculoComponent);
  tela.componentRef.setInput('recusa', recusa);
  tela.componentRef.setInput('item', ITEM);
  tela.detectChanges();
  await responderVocabulario(resposta);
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

async function responderVocabulario({ corpo, status }: typeof VOCABULARIO_ENTREGUE) {
  await new Promise((resolve) => setTimeout(resolve));
  const headers: Record<string, string> =
    status >= 400 ? { 'Content-Type': 'application/problem+json' } : {};
  TestBed.inject(HttpTestingController)
    .match(vocabularioDasCausas(BASE))
    .forEach((pedido) => pedido.flush(corpo, { status, statusText: 'resposta', headers }));
  await new Promise((resolve) => setTimeout(resolve));
}

describe('RecusaDoCalculoComponent', () => {
  it('sem o vocabulário, leva à tela das pendências sem nomear a causa', async () => {
    const recusa = recusaCom({ code: SEM_MODALIDADE, detail: 'Há inscrição sem modalidade.' });
    const { atalhos } = await montar(recusa, {
      corpo: { title: 'Falhou', status: 500, code: 'x' },
      status: 500,
    });

    expect(atalhos()).toEqual([
      [
        'Ver inscrições com pendência',
        '/processo-seletivo/processo/classificacao/produto/pendencias',
      ],
    ]);
  });

  it('mostra as causas na ordem da API e um atalho por causa que tem lista', async () => {
    const causas = [
      mockValidationError({ code: CONFLITO, message: 'Há conflito sem decisão.' }),
      mockValidationError({ code: SEM_LISTA, message: 'A regra ainda não tem cálculo.' }),
      mockValidationError({ code: SEM_MODALIDADE, message: 'Há inscrição sem modalidade.' }),
      mockValidationError({ code: SEM_MODALIDADE, message: 'Outra inscrição sem modalidade.' }),
    ];
    const { mensagens, atalhos } = await montar(recusaCom({ code: CONFLITO, errors: causas }));

    expect(mensagens()).toEqual(causas.map((causa) => causa.message));
    expect(atalhos()).toEqual([
      [
        'Ver inscrições: Conflito do INEP sem decisão',
        '/processo-seletivo/processo/classificacao/produto/pendencias?causa=CONFLITO_DO_INEP',
      ],
      [
        'Ver inscrições: Sem modalidade de concorrência',
        '/processo-seletivo/processo/classificacao/produto/pendencias?causa=SEM_MODALIDADE',
      ],
    ]);
  });

  it('com uma só causa, mostra o detalhe do problema e o atalho dela', async () => {
    const { mensagens, atalhos } = await montar(
      recusaCom({ code: SEM_MODALIDADE, detail: 'Há inscrição sem modalidade.' }),
    );

    expect(mensagens()).toEqual(['Há inscrição sem modalidade.']);
    expect(atalhos()).toHaveLength(1);
  });

  it('sem resposta do servidor, avisa que não se sabe o resultado e não oferece atalho', async () => {
    const { elemento, atalhos } = await montar({ problema: null, incerta: true });

    expect(elemento.textContent).toContain(TEXTO_PADRAO_DA_RESPOSTA_INCERTA);
    expect(atalhos()).toEqual([]);
  });

  it('sem recusa, não mostra nada', async () => {
    const { elemento } = await montar(null);

    expect(elemento.textContent?.trim()).toBe('');
  });
});

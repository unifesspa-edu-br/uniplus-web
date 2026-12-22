import { HttpHeaders } from '@angular/common/http';
import { apiOk, type ProblemDetails } from '@uniplus/shared-core/http';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from './wizard/shared/releitura-do-snapshot.service';

const LINHAS = [
  'Foi recusada a gravação: A taxa de inscrição. Grave novamente o passo Pagamento para concluir o restante. Valor recusado. (código valor)',
  'Cobrança recusada. (código geral)',
];
const RECUSA: Partial<ProblemDetails> = {
  status: 422,
  code: 'recusa',
  errors: [
    { field: 'valor', code: 'valor', message: 'Valor recusado.' },
    { code: 'geral', message: 'Cobrança recusada.' },
  ],
};
const ANTERIOR = { mensagens: ['Recusa anterior.'], referencias: [] };
const RELEITURA_FALHOU =
  'Não foi possível reler o processo. Tente novamente a leitura antes de editar.';

type Pagina = {
  repetirGravacao: () => Promise<void>;
  tentarReleitura: () => Promise<void>;
};

describe('Recusa da repetição da gravação', () => {
  beforeEach(configurarPagina);
  afterEach(() => document.body.replaceChildren());

  const aceite = () => apiOk(undefined, 204, new HttpHeaders());
  const recusa = () => errorResult(mockProblemDetails(RECUSA));
  const semResposta = () => errorResult(mockProblemDetails({ status: 503, code: 'erro' }));

  /** Uma gravação sem resposta, cuja repetição recebe `resposta`. */
  async function deixarSemResposta(
    resposta: () => ReturnType<typeof aceite | typeof recusa> = recusa,
  ) {
    const montagem = montarPagina();
    document.body.appendChild(montagem.fixture.nativeElement);
    const injetor = montagem.fixture.debugElement.injector;
    const reler = vi.spyOn(injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    let tentativas = 0;
    await injetor
      .get(GravacaoDoProcesso)
      .gravarPasso(
        'taxa',
        {},
        () => of(++tentativas === 1 ? semResposta() : resposta()),
        'Pagamento',
      );
    montagem.fixture.detectChanges();
    return { ...montagem, reler, pagina: montagem.fixture.componentInstance as unknown as Pagina };
  }

  async function assentar({ fixture }: ReturnType<typeof montarPagina>): Promise<void> {
    fixture.detectChanges();
    await new Promise((resolve) => setTimeout(resolve, 30));
  }

  const caixa = () => document.querySelector<HTMLElement>('.step-error');
  const linhas = () =>
    [...(caixa()?.querySelectorAll('li') ?? [])].map((item) => item.textContent?.trim());
  const paragrafo = () => document.querySelector<HTMLElement>('[aria-live="polite"][tabindex]');

  it('lista na caixa uma linha por causa, com o foco nela e sem repetir no parágrafo', async () => {
    const montagem = await deixarSemResposta();

    await montagem.pagina.repetirGravacao();
    await assentar(montagem);

    expect(linhas()).toEqual(LINHAS);
    expect(document.activeElement).toBe(caixa());
    expect(paragrafo()?.textContent?.trim()).toBe('');
    expect(paragrafo()?.getAttribute('role')).toBe('status');
  });

  it('a partir de outro passo, leva a referência do passo de origem sem navegar', async () => {
    const montagem = await deixarSemResposta();
    montagem.store.goTo(6);
    await assentar(montagem);

    await montagem.pagina.repetirGravacao();
    await assentar(montagem);

    expect(montagem.store.passoAtual()).toBe(6);
    expect(montagem.store.erroDoPasso()?.referencias.map((item) => item.passo)).toEqual([
      'Passo 3 — Pagamento',
    ]);
    expect(linhas()).toEqual(LINHAS);
    expect(document.activeElement).toBe(caixa());
  });

  it('com a releitura em falha, mostra a recusa de novo, com o foco, depois de reler', async () => {
    const montagem = await deixarSemResposta();
    montagem.reler.mockResolvedValueOnce('falhou');
    await montagem.pagina.repetirGravacao();
    await assentar(montagem);
    expect(linhas()).toEqual(LINHAS);
    expect(paragrafo()?.textContent?.trim()).toBe(RELEITURA_FALHOU);
    expect(paragrafo()?.getAttribute('role')).toBe('alert');
    caixa()?.blur();

    await montagem.pagina.tentarReleitura();
    await assentar(montagem);

    expect(linhas()).toEqual(LINHAS);
    expect(document.activeElement).toBe(caixa());
    expect(paragrafo()?.textContent?.trim()).toBe('');
    expect(montagem.store.releituraPendente()).toBe(false);
  });

  it('troca pela recusa a caixa que estava aberta', async () => {
    const montagem = await deixarSemResposta();
    montagem.store.definirErroDoPasso(ANTERIOR);

    await montagem.pagina.repetirGravacao();
    await assentar(montagem);

    expect(linhas()).toEqual(LINHAS);
  });

  it('apaga no aceite a caixa que estava aberta no início da repetição', async () => {
    const montagem = await deixarSemResposta(aceite);
    montagem.store.definirErroDoPasso(ANTERIOR);

    await montagem.pagina.repetirGravacao();
    await assentar(montagem);

    expect(montagem.store.erroDoPasso()).toBeNull();
    expect(caixa()).toBeNull();
  });

  it('no aceite, conserva a caixa que apareceu durante a repetição', async () => {
    const posterior = { mensagens: ['Recusa posterior.'], referencias: [] };
    const montagem: Awaited<ReturnType<typeof deixarSemResposta>> = await deixarSemResposta(() => {
      montagem.store.definirErroDoPasso(posterior);
      return aceite();
    });
    montagem.store.definirErroDoPasso(ANTERIOR);

    await montagem.pagina.repetirGravacao();

    expect(montagem.store.erroDoPasso()).toBe(posterior);
  });

  it('sem resposta outra vez, deixa a caixa como estava', async () => {
    const montagem = await deixarSemResposta(semResposta);
    montagem.store.definirErroDoPasso(ANTERIOR);

    await montagem.pagina.repetirGravacao();

    expect(montagem.store.erroDoPasso()).toBe(ANTERIOR);
    expect(montagem.reler).not.toHaveBeenCalled();
  });
});

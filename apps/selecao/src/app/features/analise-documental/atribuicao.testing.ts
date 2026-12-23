import type { HttpTestingController, TestRequest } from '@angular/common/http/testing';
import type {
  CadastroDaBancaDto,
  DesignacaoEmExercicioNaBancaDto,
  RegrasDaChamadaDto,
  ResumoDosCadastrosDaBancaDto,
} from '@uniplus/shared-data/selecao';

import {
  URL_DA_BANCA,
  assentar,
  botoes,
  cadastro,
  clicar,
  resumo,
  responder,
  type Fixture,
} from './analise-documental.testing';

export const PESSOAS: readonly DesignacaoEmExercicioNaBancaDto[] = [
  { designacaoId: 'd1', nome: 'Pessoa Exemplo', emAnalise: 2 },
  { designacaoId: 'd2', nome: null, emAnalise: 0 },
];

export function resumoDeQuemConduz(
  chamada: Partial<RegrasDaChamadaDto> = {},
): ResumoDosCadastrosDaBancaDto {
  return { ...resumo(chamada), podeConduzir: true };
}

export function cadastros(quantidade: number): CadastroDaBancaDto[] {
  return Array.from({ length: quantidade }, (_, indice) =>
    cadastro({ avaliacaoId: `a${indice + 1}` }),
  );
}

function raiz(fixture: Fixture): HTMLElement {
  return fixture.nativeElement as HTMLElement;
}

export function caixasDasLinhas(fixture: Fixture): HTMLInputElement[] {
  return Array.from(raiz(fixture).querySelectorAll<HTMLInputElement>('td input[type="checkbox"]'));
}

export function caixaDaPagina(fixture: Fixture): HTMLInputElement | null {
  return raiz(fixture).querySelector('sel-barra-da-atribuicao input[type="checkbox"]');
}

export function dialogo(fixture: Fixture): HTMLDialogElement | null {
  return raiz(fixture).querySelector('dialog');
}

export function textoDoDialogo(fixture: Fixture): string {
  return dialogo(fixture)?.textContent?.replace(/\s+/g, ' ') ?? '';
}

export async function marcar(fixture: Fixture, ...indices: readonly number[]): Promise<void> {
  indices.forEach((indice) => caixasDasLinhas(fixture)[indice].click());
  await assentar(fixture);
}

export function marcadas(fixture: Fixture): number[] {
  return caixasDasLinhas(fixture).flatMap((caixa, indice) => (caixa.checked ? [indice] : []));
}

export function botaoDeAtribuir(fixture: Fixture): HTMLButtonElement {
  return botoes(fixture, 'Atribuir ou redistribuir')[0];
}

export function botaoDeConfirmar(fixture: Fixture): HTMLButtonElement {
  return botoes(fixture, 'Confirmar atribuição')[0];
}

export function pedidoDasPessoas(http: HttpTestingController): TestRequest {
  return http.expectOne(`${URL_DA_BANCA}/designacoes-em-exercicio`);
}

export function pedidoDaAtribuicao(http: HttpTestingController): TestRequest {
  return http.expectOne(
    (req) => req.method === 'POST' && req.url === `${URL_DA_BANCA}/atribuicoes`,
  );
}

export async function abrirDialogo(
  fixture: Fixture,
  http: HttpTestingController,
  pessoas: readonly DesignacaoEmExercicioNaBancaDto[] = PESSOAS,
): Promise<void> {
  await clicar(fixture, 'Atribuir ou redistribuir');
  pedidoDasPessoas(http).flush(pessoas);
  await assentar(fixture);
}

export function campoDaPessoa(fixture: Fixture): HTMLSelectElement {
  return raiz(fixture).querySelector('dialog select') as HTMLSelectElement;
}

export function campoDaJustificativa(fixture: Fixture): HTMLTextAreaElement {
  return raiz(fixture).querySelector('dialog textarea') as HTMLTextAreaElement;
}

export async function preencher(
  fixture: Fixture,
  designacaoId: string,
  justificativa: string,
): Promise<void> {
  campoDaPessoa(fixture).value = designacaoId;
  campoDaPessoa(fixture).dispatchEvent(new Event('change'));
  campoDaJustificativa(fixture).value = justificativa;
  campoDaJustificativa(fixture).dispatchEvent(new Event('input'));
  await assentar(fixture);
}

export async function confirmar(fixture: Fixture): Promise<void> {
  await clicar(fixture, 'Confirmar atribuição');
}

/** Responde que gravou e devolve a lista e o resumo que a tela relê. */
export async function aceitar(
  fixture: Fixture,
  http: HttpTestingController,
  pedido: TestRequest,
  relidos: readonly CadastroDaBancaDto[],
): Promise<void> {
  pedido.flush(
    { atribuidaEm: '2027-01-12T15:00:00Z', atribuicoes: [] },
    { status: 201, statusText: 'Created' },
  );
  await assentar(fixture);
  await responder(fixture, http, relidos, resumoDeQuemConduz());
}

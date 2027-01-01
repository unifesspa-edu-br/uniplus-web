import type { TestRequest } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { PERMISSAO, PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { ManifestacaoDeInteresseCodigo } from '@uniplus/shared-data/selecao';
import {
  FASE_ID,
  PROCESSO_ID,
  ROTA_DO_PROCESSO,
  faseDoCronograma,
  montar,
  processo,
  type Tela,
} from './escolha-da-fase.testing';
import { ManifestacaoDeInteressePage } from './manifestacao-de-interesse.page';

export const DEFINIR = PERMISSAO.selecao.manifestacoesDeInteresseDefinirPrazo;
export const CONSULTAR = PERMISSAO.selecao.manifestacoesDeInteresseConsultar;
export const CODIGO_DE_PRAZO_NAO_ENCONTRADO =
  'uniplus.selecao.manifestacao_de_interesse.prazo_nao_encontrado';

export const rotaDoPrazo = (numero = 1) =>
  `${ROTA_DO_PROCESSO}/fases/${FASE_ID}/chamadas/${numero}/prazo-da-manifestacao`;
export const rotaDaLista = (numero = 1) =>
  `${ROTA_DO_PROCESSO}/fases/${FASE_ID}/chamadas/${numero}/manifestacoes-de-interesse`;
export const ROTA_DA_PREVISAO = `${ROTA_DO_PROCESSO}/fases/${FASE_ID}/manifestacao-de-interesse`;

/** Início e fim como a API os devolve, com microssegundos; na hora de Belém, 10/02 8h a 12/02 18h. */
export const PRAZO = {
  numeroDaChamada: 1,
  inicio: '2027-02-10T11:00:00.123456+00:00',
  fim: '2027-02-12T21:00:59+00:00',
  definidoEm: '2027-02-01T12:00:00+00:00',
};

export type Previsao = `${ManifestacaoDeInteresseCodigo}` | null;

export interface Cenario {
  readonly permissoes?: readonly string[];
  readonly previsao?: Previsao;
  readonly chamada?: string;
  readonly fases?: ReturnType<typeof faseDoCronograma>[];
}

export type TelaDaManifestacao = Tela<ManifestacaoDeInteressePage>;

export function comPermissoes(concedidas: readonly string[]): void {
  const temAlguma = (...codigos: string[]) => codigos.some((c) => concedidas.includes(c));
  TestBed.configureTestingModule({
    providers: [{ provide: PermissoesService, useValue: { temAlguma } }],
  });
}

export function processoComPrevisao(previsao: Previsao) {
  return {
    manifestacaoDeInteresse: previsao && {
      codigo: ManifestacaoDeInteresseCodigo[previsao],
      rotulo: previsao,
    },
  };
}

export function versaoPublicada(fases = processo().cronogramaFases) {
  return {
    configuracao: {
      nome: processo().nome,
      cronogramaFases: {
        fases: fases.map((fase) => ({
          ...fase,
          organizadaEmChamadas: fase.tipoFase.organizadaEmChamadas,
        })),
      },
    },
  };
}

/** Abre a página e responde o processo; as leituras da chamada ficam pendentes. */
export async function abrir(cenario: Cenario = {}): Promise<TelaDaManifestacao> {
  const {
    permissoes = [DEFINIR, CONSULTAR],
    previsao = 'CONFIRMA_A_CADA_CHAMADA',
    chamada,
    fases,
  } = cenario;
  comPermissoes(permissoes);
  const entradas = { processoId: PROCESSO_ID, faseChave: 'MATRICULA', chamada };
  const tela = await montar(ManifestacaoDeInteressePage, entradas);
  await tela.responder(`${ROTA_DO_PROCESSO}/snapshot-vigente`, versaoPublicada(fases));
  await tela.responder(ROTA_DA_PREVISAO, processoComPrevisao(previsao));
  return tela;
}

function pedidoDe(tela: TelaDaManifestacao, metodo: string, url: string): TestRequest {
  return tela.api.expectOne((p) => p.method === metodo && p.url === url);
}

export interface Causa {
  readonly field?: string;
  readonly code: string;
  readonly message: string;
}

/** Responde com o erro no formato da API: o código dele, ou as causas por campo. */
export async function recusar(
  tela: TelaDaManifestacao,
  pedido: TestRequest,
  status: number,
  motivo: string | readonly Causa[],
): Promise<void> {
  const detalhe =
    typeof motivo === 'string' ? { code: motivo } : { code: 'uniplus.validacao', errors: motivo };
  const corpo = { type: 'about:blank', title: 'Recusa', status, traceId: 't', ...detalhe };
  const headers = { 'Content-Type': 'application/problem+json' };
  pedido.flush(corpo, { status, statusText: 'recusa', headers });
  await tela.propagar();
}

export const leituraDoPrazo = (tela: TelaDaManifestacao, numero = 1) =>
  pedidoDe(tela, 'GET', rotaDoPrazo(numero));

export const gravacaoDoPrazo = (tela: TelaDaManifestacao, numero = 1) =>
  pedidoDe(tela, 'PUT', rotaDoPrazo(numero));

export async function responderSemPrazo(tela: TelaDaManifestacao, numero = 1): Promise<void> {
  await recusar(tela, leituraDoPrazo(tela, numero), 404, CODIGO_DE_PRAZO_NAO_ENCONTRADO);
}

export async function aceitar(tela: TelaDaManifestacao, pedido: TestRequest): Promise<void> {
  pedido.flush(null, { status: 204, statusText: 'No Content' });
  await tela.propagar();
}

function campos(tela: TelaDaManifestacao): HTMLInputElement[] {
  return [...tela.host.querySelectorAll<HTMLInputElement>('input[type="datetime-local"]')];
}

export const valoresDoPrazo = (tela: TelaDaManifestacao) => campos(tela).map((c) => c.value);

export async function digitar(tela: TelaDaManifestacao, qual: 'inicio' | 'fim', valor: string) {
  const campo = campos(tela)[qual === 'inicio' ? 0 : 1];
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  await tela.propagar();
}

export async function enviar(tela: TelaDaManifestacao): Promise<void> {
  await tela.clicar('Registrar prazo');
}

/** O texto que o campo mostra como recusa. */
export function erroDoCampo(tela: TelaDaManifestacao, qual: 'inicio' | 'fim'): string {
  const campo = campos(tela)[qual === 'inicio' ? 0 : 1];
  return campo.closest('label')?.querySelector('.field__error')?.textContent?.trim() ?? '';
}

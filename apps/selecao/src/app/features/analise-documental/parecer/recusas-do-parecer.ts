import { type ProblemDetails, type ProblemValidationError } from '@uniplus/shared-core/http';
import type { PedidoDeParecerDto } from '@uniplus/shared-data/selecao';
import type { RecusaDoCampo } from '@uniplus/shared-ui/components';

import { recusaVista, type TabelaDeRecusas } from '@uniplus/shared-ui/components';
import type { RecusaDoComando } from '@uniplus/shared-core/http';
import type { DecisoesDosDocumentos } from '../../comum-das-bancas/decisoes-dos-documentos';
import {
  causasNoResumo,
  comMaisUm,
  identificadorDaCausa,
} from '../../comum-das-bancas/recusas-nos-documentos';
import { TEXTOS_DA_VERSAO_DO_CADASTRO } from '../cadastro/textos-da-versao-do-cadastro';
import { ehCampoDoAceite } from './aceite-do-cadastro';
import { SEM_ERROS, type CampoDoAceite, type ErrosDoParecer } from './erros-do-parecer';

const TABELA: TabelaDeRecusas = {
  prefixos: ['uniplus.selecao.'],
  textos: {
    'parecer_da_banca.aceite_com_exigencia_nao_atendida':
      'Há exigência do edital não atendida. O motivo e a justificativa do aceite não serão enviados. Registre de novo.',
    ...TEXTOS_DA_VERSAO_DO_CADASTRO,
    // No parecer, o que há para conferir depois da mudança são os documentos.
    'avaliacao.precondicao_falhou':
      'O cadastro mudou depois que você o abriu. Confira os documentos antes de registrar.',
  },
};

/** O que há na tela agora: só neles uma recusa pode aparecer junto ao campo. */
export interface CamposEmTela {
  readonly decisoes: DecisoesDosDocumentos;
  readonly chaves: readonly string[];
  /** Se o bloco do aceite está em tela. */
  readonly comAceite: boolean;
}

export interface RecusaDoParecer {
  readonly erros: ErrosDoParecer;
  /** As que não têm campo na tela, para o resumo. */
  readonly gerais: readonly RecusaDoCampo[];
  readonly incerta: boolean;
}

type Destino =
  | { readonly grupo: 'conferencia'; readonly chave: string }
  | { readonly grupo: 'aceite'; readonly campo: CampoDoAceite };

const CAMPO_DE_MARCACAO = /^marcacoes\[(\d+)\](?:\.(?:chave|resposta))?$/;

function destinoNaConferencia(
  causa: ProblemValidationError,
  enviado: PedidoDeParecerDto,
): Destino | null {
  const posicao = CAMPO_DE_MARCACAO.exec(causa.field ?? '')?.[1];
  const chave =
    identificadorDaCausa(causa, 'marcacoes') ?? enviado.marcacoes[Number(posicao)]?.chave;
  return chave ? { grupo: 'conferencia', chave } : null;
}

/** O destino das recusas que não são de um documento. */
function destinoDa(causa: ProblemValidationError, enviado: PedidoDeParecerDto): Destino | null {
  const campo = causa.field ?? '';
  if (ehCampoDoAceite(campo)) return { grupo: 'aceite', campo };
  return campo.startsWith('marcacoes') ? destinoNaConferencia(causa, enviado) : null;
}

function estaEmTela(destino: Destino, tela: CamposEmTela): boolean {
  if (destino.grupo === 'conferencia') return tela.chaves.includes(destino.chave);
  return tela.comAceite;
}

function marcar(erros: ErrosDoParecer, destino: Destino, texto: string): ErrosDoParecer {
  if (destino.grupo === 'conferencia') {
    return { ...erros, conferencia: comMaisUm(erros.conferencia, destino.chave, texto) };
  }
  return { ...erros, aceite: comMaisUm(erros.aceite, destino.campo, texto) };
}

function distribuir(
  problema: ProblemDetails,
  enviado: PedidoDeParecerDto,
  tela: CamposEmTela,
): Omit<RecusaDoParecer, 'incerta'> {
  const nosDocumentos = tela.decisoes.recusas(problema.errors ?? [], enviado.itens);
  let erros: ErrosDoParecer = { ...SEM_ERROS, documentos: nosDocumentos.erros };
  const semCampo: ProblemValidationError[] = [];
  for (const causa of nosDocumentos.restantes) {
    const destino = destinoDa(causa, enviado);
    if (destino && estaEmTela(destino, tela)) erros = marcar(erros, destino, causa.message);
    else semCampo.push(causa);
  }
  return { erros, gerais: causasNoResumo(semCampo, problema, tela.decisoes.documentos(), TABELA) };
}

/** Todas as recusas, cada uma no seu campo por posição e identificador; as demais no resumo. */
export function recusaDoParecer(
  recusa: RecusaDoComando | null,
  enviado: PedidoDeParecerDto | null,
  tela: CamposEmTela,
): RecusaDoParecer {
  const problema = recusa?.problema;
  if (!problema?.errors?.length || !enviado) {
    const { gerais, incerta } = recusaVista(recusa, {}, TABELA);
    return { erros: SEM_ERROS, gerais, incerta };
  }
  return { ...distribuir(problema, enviado, tela), incerta: recusa?.incerta ?? false };
}

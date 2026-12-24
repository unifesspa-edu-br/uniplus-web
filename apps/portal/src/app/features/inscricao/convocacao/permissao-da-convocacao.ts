import type {
  FormularioDaConvocacaoResumoDto,
  ItemLiberadoDto,
} from '@uniplus/shared-data/selecao';
import {
  type PermissaoDeEdicao,
  type ValorJson,
  campoDaExigencia,
} from '@uniplus/shared-inscricao/formulario';
import { conteudoIgualSemOrdemDeChaves as conteudoIgual } from '@uniplus/shared-utils';

import {
  type EdicaoDoFormulario,
  type Mudanca,
  type Ocorrencia,
  mudancas,
} from '../formulario/tipos-das-edicoes-nao-salvas';
import { impedimentoDoEnvio } from './impedimento-do-envio';
import { situacaoDoEnvio } from './situacao-do-envio';

/** O que a API deixa mudar num formulário que não está todo aberto. */
export interface RestricaoDaConvocacao {
  readonly caso: 'so-os-pedidos' | 'envio-nao-aceito';
  /** Os endereços do que se pode mudar; nenhum quando o envio não é aceito. */
  readonly itens: readonly string[];
  readonly motivo: string;
}

/** Nula quando tudo se edita, inclusive enquanto a API não informa o que aceita. */
export function restricaoDaConvocacao(
  resumo: FormularioDaConvocacaoResumoDto,
): RestricaoDaConvocacao | null {
  if (resumo.aceitaEnvio === false) {
    const motivo = impedimentoDoEnvio(resumo) ?? situacaoDoEnvio(resumo).texto;
    return { caso: 'envio-nao-aceito', itens: [], motivo };
  }
  const liberados = resumo.itensLiberados ?? [];
  if (liberados.length === 0) return null;
  return { caso: 'so-os-pedidos', itens: liberados.map(enderecoDo), motivo: motivoDos(liberados) };
}

export function enderecoDo({ documento, dado, pessoa }: ItemLiberadoDto): string {
  if (documento) return campoDaExigencia(documento.exigenciaId, pessoa?.ocorrenciaId ?? null);
  const grupo = dado?.grupoCodigo;
  const codigo = dado?.codigo ?? '';
  return grupo && pessoa ? `${grupo}.${pessoa.ocorrenciaId}.${codigo}` : codigo;
}

function motivoDos(liberados: readonly ItemLiberadoDto[]): string {
  const nomes = liberados.map(({ nome, pessoa }) => (pessoa ? `${nome} (${pessoa.rotulo})` : nome));
  const lista = [...new Set(nomes)].join(', ');
  return `Seu cadastro está em análise. Agora só é possível mudar o que foi pedido: ${lista}.`;
}

/**
 * O que, das mudanças ainda não gravadas, a permissão admite: as respostas pedidas. Termo não se
 * muda, e ninguém entra nem sai de um grupo.
 */
export function edicaoPermitida(
  { anterior, respostas, grupos }: EdicaoDoFormulario,
  permissao: PermissaoDeEdicao,
): EdicaoDoFormulario {
  const pedidas = Object.entries(respostas).filter(([dado]) => permissao.foiPedido(dado));
  return {
    anterior,
    respostas: Object.fromEntries(pedidas),
    grupos: gruposPedidos(grupos, permissao),
    termos: {},
  };
}

function gruposPedidos(
  grupos: EdicaoDoFormulario['grupos'],
  permissao: PermissaoDeEdicao,
): EdicaoDoFormulario['grupos'] {
  const pedidos = Object.entries(grupos).map(([grupo, alteracoes]) => {
    const permitidas = alteracoes.flatMap((a) => soOsDadosPedidos(grupo, a, permissao));
    return [grupo, permitidas] as const;
  });
  return Object.fromEntries(pedidos.filter(([, alteracoes]) => alteracoes.length > 0));
}

/** De quem já está gravado no grupo, a mudança só nos dados pedidos. */
function soOsDadosPedidos(
  grupo: string,
  { anterior, valor }: Mudanca<Ocorrencia>,
  permissao: PermissaoDeEdicao,
): Mudanca<Ocorrencia>[] {
  if (!anterior || !valor) return [];
  const alteradas = mudancas(anterior.respostas ?? {}, valor.respostas ?? {});
  const pedidas = Object.entries(alteradas).filter(([dado]) =>
    permissao.foiPedido(`${grupo}.${anterior.id}.${dado}`),
  );
  const mudada = comAsMudancas(anterior, pedidas);
  return conteudoIgual(mudada, anterior) ? [] : [{ anterior, valor: mudada }];
}

/** A pessoa como está gravada, com as respostas mudadas por cima; a apagada continua apagada. */
function comAsMudancas(
  anterior: Ocorrencia,
  alteradas: readonly (readonly [string, Mudanca<ValorJson>])[],
): Ocorrencia {
  const respostas: Record<string, ValorJson> = { ...anterior.respostas };
  for (const [dado, { valor }] of alteradas) {
    if (valor === undefined) delete respostas[dado];
    else respostas[dado] = valor;
  }
  return { ...anterior, respostas };
}

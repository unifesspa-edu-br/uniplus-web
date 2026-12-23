import { conteudoIgualSemOrdemDeChaves } from '@uniplus/shared-utils';
import type { SimulacaoDoFormulario } from '@uniplus/shared-inscricao/formulario';

import type { EscolhaDoCurso } from './escolha-do-curso';
import type { FormularioParaConflito } from './gravacao-da-inscricao.tipo';
import type { FormularioCarregado } from './formularios-da-inscricao';
import type { InscricaoCarregada } from './leitura-da-inscricao';
import { escolhaInicialDeOfertas } from '../oferta-da-inscricao';

import {
  mudancas,
  type EdicaoDoFormulario,
  type Grupo,
  type Mudanca,
  type Ocorrencia,
  type TelaDaInscricao,
  type EdicoesNaoSalvas,
} from './tipos-das-edicoes-nao-salvas';

export type {
  TelaDaInscricao,
  EdicoesNaoSalvas,
  AvisoDeEdicao,
  ResultadoDasEdicoes,
} from './tipos-das-edicoes-nao-salvas';
export { reaplicarEdicoes } from './reaplicacao-das-edicoes';

function ocorrenciasPorId(
  ocorrencias: readonly Ocorrencia[] | null | undefined,
): Record<string, Ocorrencia> {
  return Object.fromEntries((ocorrencias ?? []).map((ocorrencia) => [ocorrencia.id, ocorrencia]));
}

function mudancasDoGrupo(
  codigo: string,
  anterior: SimulacaoDoFormulario,
  atual: SimulacaoDoFormulario,
) {
  return Object.values(
    mudancas(ocorrenciasPorId(anterior.grupos?.[codigo]), ocorrenciasPorId(atual.grupos?.[codigo])),
  );
}

function mudancasDosGrupos(
  anterior: SimulacaoDoFormulario,
  atual: SimulacaoDoFormulario,
  grupos: readonly Grupo[],
): Record<string, readonly Mudanca<Ocorrencia>[]> {
  const porGrupo = grupos.map(
    ({ codigo }) => [codigo, mudancasDoGrupo(codigo, anterior, atual)] as const,
  );
  return Object.fromEntries(porGrupo.filter(([, alteracoes]) => alteracoes.length > 0));
}

type RespostasNaTela = Pick<TelaDaInscricao, 'simulacao' | 'termosAceitos'>;

function respostasAlteradas(anterior: FormularioCarregado, tela: RespostasNaTela) {
  return Object.fromEntries(
    anterior.formulario.formulario.coleta.itens.flatMap(({ dadoCodigo }) => {
      const antes = anterior.gravado.respostas?.[dadoCodigo];
      const depois = tela.simulacao.respostas?.[dadoCodigo];
      const exibido = (anterior.baseExibida ?? anterior.inicial).respostas?.[dadoCodigo];
      return conteudoIgualSemOrdemDeChaves(exibido, depois)
        ? []
        : [[dadoCodigo, { anterior: antes, valor: depois }]];
    }),
  );
}

function termosAlterados(anterior: FormularioCarregado, tela: RespostasNaTela) {
  const aceitos = tela.termosAceitos.get(anterior.formulario.codigo) ?? [];
  return Object.fromEntries(
    anterior.formulario.formulario.termos.flatMap(({ codigo }) => {
      const antes = anterior.termosGravados.includes(codigo);
      const depois = aceitos.includes(codigo);
      return antes === depois ? [] : [[codigo, { anterior: antes, valor: depois }]];
    }),
  );
}

/** O que a tela tem de diferente do que está gravado num formulário. */
export function edicaoDoFormulario(
  anterior: FormularioCarregado,
  tela: RespostasNaTela,
): EdicaoDoFormulario {
  return {
    anterior,
    respostas: respostasAlteradas(anterior, tela),
    termos: termosAlterados(anterior, tela),
    grupos: mudancasDosGrupos(
      anterior.gravado,
      tela.simulacao,
      anterior.formulario.formulario.coleta.grupos,
    ),
  };
}

function mudancasDasOfertas(carregada: InscricaoCarregada, tela: TelaDaInscricao) {
  const gravadas = carregada.inscricao.escolhasDeCurso;
  return mudancas<string | null>(
    {
      ofertaCursoId: gravadas.ofertaCursoId,
      ofertaCursoSegundaOpcaoId: gravadas.ofertaCursoSegundaOpcaoId ?? null,
    },
    { ...tela.ofertas },
  );
}

function mudancaDaLista(carregada: InscricaoCarregada, tela: TelaDaInscricao) {
  const anterior = carregada.inscricao.escolhasDeCurso.ofertaCursoListaDeEsperaId ?? null;
  const valor = tela.respostaDaLista;
  return valor !== undefined && valor !== anterior ? { anterior, valor } : undefined;
}

export function edicoesNaoSalvas(
  carregada: InscricaoCarregada,
  tela: TelaDaInscricao,
): EdicoesNaoSalvas {
  const ofertas = mudancasDasOfertas(carregada, tela);
  return {
    respostaDaLista: mudancaDaLista(carregada, tela),
    formularios: carregada.formularios.map((formulario) => edicaoDoFormulario(formulario, tela)),
    ofertas: {
      ofertaCursoId: ofertas['ofertaCursoId'],
      ofertaCursoSegundaOpcaoId: ofertas['ofertaCursoSegundaOpcaoId'],
    },
  };
}

export function edicoesDaTela(
  carregada: InscricaoCarregada | null,
  formulario: FormularioParaConflito | undefined,
  escolha: EscolhaDoCurso,
): EdicoesNaoSalvas | undefined {
  if (!formulario || !carregada) return undefined;
  return edicoesNaoSalvas(carregada, {
    simulacao: formulario.simulacao(),
    termosAceitos: formulario.termosAceitosPorFormulario(),
    ofertas: escolha.escolhidas(),
    respostaDaLista: escolha.respostaDaLista(),
  });
}

export function haEdicoes(
  edicoes: EdicoesNaoSalvas | undefined,
  carregada: InscricaoCarregada | null,
  fixas: ReadonlyMap<string, Readonly<Record<string, unknown>>>,
): boolean {
  if (!edicoes || !carregada) return false;
  return Boolean(
    edicoes.respostaDaLista ||
      ofertasAlteradas(edicoes, carregada) ||
      edicoes.formularios.some((f) =>
        formularioAlterado(f, fixas.get(f.anterior.formulario.codigo) ?? {}),
      ),
  );
}

function ofertasAlteradas(edicoes: EdicoesNaoSalvas, carregada: InscricaoCarregada): boolean {
  const inicial = escolhaInicialDeOfertas(
    carregada.inscricao.escolhasDeCurso,
    carregada.ofertas,
    carregada.numeroDeOpcoes,
  );
  return Boolean(
    (edicoes.ofertas.ofertaCursoId && edicoes.ofertas.ofertaCursoId.valor !== inicial.oferta) ||
      (edicoes.ofertas.ofertaCursoSegundaOpcaoId &&
        edicoes.ofertas.ofertaCursoSegundaOpcaoId.valor !== inicial.segunda),
  );
}

export function formularioAlterado(
  f: EdicaoDoFormulario,
  fixas: Readonly<Record<string, unknown>> = {},
): boolean {
  return (
    Object.keys(f.respostas).some((codigo) => !(codigo in fixas)) ||
    [f.termos, f.grupos].some((itens) => Object.keys(itens).length > 0)
  );
}

import type { SimulacaoDoFormulario, ValorJson } from '@uniplus/shared-inscricao/formulario';

import type { OfertasEscolhidas } from './corpo-da-inscricao';
import type { FormularioCarregado } from './formularios-da-inscricao';

export type Ocorrencia = NonNullable<NonNullable<SimulacaoDoFormulario['grupos']>[string]>[number];
export type Item = FormularioCarregado['formulario']['formulario']['coleta']['itens'][number];
export type Grupo = FormularioCarregado['formulario']['formulario']['coleta']['grupos'][number];
export type Termo = FormularioCarregado['formulario']['formulario']['termos'][number];

export interface TelaDaInscricao {
  readonly simulacao: SimulacaoDoFormulario;
  readonly termosAceitos: ReadonlyMap<string, readonly string[]>;
  readonly ofertas: OfertasEscolhidas;
  readonly respostaDaLista?: string | null;
}

export interface Mudanca<T> {
  readonly anterior: T | undefined;
  readonly valor: T | undefined;
}

export interface EdicaoDoFormulario {
  readonly anterior: FormularioCarregado;
  readonly respostas: Readonly<Record<string, Mudanca<ValorJson>>>;
  readonly grupos: Readonly<Record<string, readonly Mudanca<Ocorrencia>[]>>;
  readonly termos: Readonly<Record<string, Mudanca<boolean>>>;
}

export interface EdicoesNaoSalvas {
  readonly formularios: readonly EdicaoDoFormulario[];
  readonly respostaDaLista?: Mudanca<string | null>;
  readonly ofertas: Readonly<Record<keyof OfertasEscolhidas, Mudanca<string | null> | undefined>>;
}

export interface AvisoDeEdicao {
  readonly formularioCodigo: string | null;
  readonly codigo: string;
  readonly rotulo: string;
  readonly motivo: 'retirada' | 'mudou' | 'divergente' | 'segunda-opcao-indisponivel';
  readonly valorGravado?: unknown;
  readonly ocorrenciaId?: string;
  readonly campoDoGrupo?: string;
  readonly ocorrenciaRemovida?: boolean;
  readonly tipo?: 'resposta' | 'termo' | 'grupo' | 'curso';
}

export interface ResultadoDasEdicoes {
  readonly formularios: readonly FormularioCarregado[];
  readonly respostaDaLista?: string | null;
  readonly ofertas: OfertasEscolhidas;
  readonly naoReaplicadas: readonly AvisoDeEdicao[];
  readonly divergentes: readonly AvisoDeEdicao[];
}

function normalizar(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(normalizar);
  if (valor === null || typeof valor !== 'object') return valor;
  return Object.fromEntries(
    Object.entries(valor)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([chave, conteudo]) => [chave, normalizar(conteudo)]),
  );
}

export function iguais(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizar(a)) === JSON.stringify(normalizar(b));
}

export function mudancas<T>(
  anterior: Readonly<Record<string, T>>,
  atual: Readonly<Record<string, T>>,
): Record<string, Mudanca<T>> {
  const codigos = new Set([...Object.keys(anterior), ...Object.keys(atual)]);
  return Object.fromEntries(
    [...codigos]
      .filter((codigo) => !iguais(anterior[codigo], atual[codigo]))
      .map((codigo) => [codigo, { anterior: anterior[codigo], valor: atual[codigo] }]),
  );
}

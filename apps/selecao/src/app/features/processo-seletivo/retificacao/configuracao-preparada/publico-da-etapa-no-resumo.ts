import { codigoComNome } from '@uniplus/shared-utils';
import { atendimentoPorExtenso } from '../bancas/modalidades-da-banca-no-resumo';
import { DADO_MODALIDADE } from '../../wizard/shared/exigencias/exigencias-documentais';
import type { DetalheNoArquivo } from './situacao-no-arquivo';

type Nomes = ReadonlyMap<string, string>;
type Condicao = {
  readonly codigoDoDado?: string;
  readonly operador?: string;
  readonly valor?: unknown;
};

interface MudancaDoPublico {
  readonly antes: unknown;
  readonly depois: unknown;
}
interface LadoDoPublico {
  readonly texto: string;
  readonly modalidades: readonly string[];
}

/** O público da etapa antes e agora, pelas modalidades quando só elas o definem. */
export function publicoAlterado(
  { antes, depois }: MudancaDoPublico,
  nomes: Nomes,
  doProcesso: { readonly antes: readonly string[]; readonly depois: readonly string[] },
): DetalheNoArquivo[] {
  const anterior = lado(antes, nomes, doProcesso.antes);
  const atual = lado(depois, nomes, doProcesso.depois);
  if (anterior.texto === atual.texto && !anterior.modalidades.length && !atual.modalidades.length)
    return [{ texto: 'Público: as condições mudam' }];
  return [
    { texto: `Público: antes, ${anterior.texto}; agora, ${atual.texto}` },
    ...lista('Modalidades do público antes', anterior, nomes),
    ...lista('Modalidades do público agora', atual, nomes),
  ];
}

function lado(condicoes: unknown, nomes: Nomes, doProcesso: readonly string[]): LadoDoPublico {
  const alternativas = (condicoes ?? []) as readonly (readonly Condicao[])[];
  if (!alternativas.length) return { texto: 'todas as pessoas candidatas', modalidades: [] };
  const citadas = modalidadesDoPublico(alternativas);
  if (!citadas) return { texto: 'quem atende às condições declaradas', modalidades: [] };
  const todas = doProcesso.length > 0 && doProcesso.every((codigo) => citadas.includes(codigo));
  return {
    texto: atendimentoPorExtenso(citadas, nomes, doProcesso),
    modalidades: todas || citadas.length === 1 ? [] : citadas,
  };
}

function modalidadesDoPublico(
  alternativas: readonly (readonly Condicao[])[],
): readonly string[] | null {
  const [[condicao] = []] = alternativas;
  const unica = alternativas.length === 1 && alternativas[0].length === 1;
  if (!unica || condicao?.codigoDoDado !== DADO_MODALIDADE) return null;
  return condicao.operador === 'ALGUM_DE' && Array.isArray(condicao.valor) && condicao.valor.length
    ? condicao.valor.map(String)
    : null;
}

function lista(texto: string, { modalidades }: LadoDoPublico, nomes: Nomes): DetalheNoArquivo[] {
  const itens = modalidades.map((codigo) => codigoComNome(codigo, nomes.get(codigo)));
  return itens.length ? [{ texto: `${texto}: ${itens.length}`, itens }] : [];
}

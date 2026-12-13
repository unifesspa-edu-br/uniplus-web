import type { CaraterDaEtapa, DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';
import { comCampo } from '../../wizard/documento/edicoes/secao-do-documento';
import type { InclusaoEmConflito } from './conflitos-com-edicao';
import { nomeDoFormulario } from '../nome-do-formulario';
import { identidadeDaParte } from '../identidade-da-parte';
import { reaplicarInclusoes } from './reaplicacao-das-inclusoes';

type Documento = DocumentoDaConfiguracao;
type Parte = 'fase' | 'etapa' | 'formulario';
type Vinculos = {
  readonly carater?: CaraterDaEtapa;
  readonly faseProdutoraChave?: string;
  readonly etapaProdutoraChave?: string;
  readonly etapaDePreAnaliseChave?: string;
};
type Entrada = { chave: string; nome: string; vinculos: Vinculos };
type Escolha = { parte: Parte; chave: string; vinculos: Vinculos };
type Estado = {
  parte: Parte;
  conflitos: InclusaoEmConflito[];
  inclusoes: readonly InclusaoEmConflito[];
};

function entradas(documento: Documento, parte: Parte): Entrada[] {
  if (parte === 'fase') return entradasDasFases(documento);
  if (parte === 'formulario') return entradasDosFormularios(documento);
  return entradasDasEtapas(documento);
}

function entradasDasFases(documento: Documento): Entrada[] {
  return (documento.cronograma?.fases ?? []).map((fase) => ({
    ...identidadeDaParte('fase', fase),
    vinculos: { etapaDePreAnaliseChave: fase.etapaDePreAnaliseChave },
  }));
}

function entradasDosFormularios(documento: Documento): Entrada[] {
  return (documento.formularios ?? []).map((formulario) => ({
    chave: formulario.codigo,
    nome: nomeDoFormulario(formulario.titulo),
    vinculos: { etapaProdutoraChave: formulario.etapaProdutoraChave },
  }));
}

function entradasDasEtapas(documento: Documento): Entrada[] {
  return (documento.etapas ?? []).map((etapa) => ({
    ...identidadeDaParte('etapa', etapa),
    vinculos: {
      carater: etapa.carater,
      faseProdutoraChave: etapa.faseProdutoraChave,
      etapaProdutoraChave: etapa.etapaProdutoraChave,
      etapaDePreAnaliseChave: etapa.etapaDePreAnaliseChave,
    },
  }));
}

function unica(lista: Entrada[], chave: string): Entrada | undefined {
  const itens = lista.filter((item) => item.chave === chave);
  return itens.length === 1 ? itens[0] : undefined;
}

function escolhas(
  documentos: [Documento, Documento, Documento],
  parte: Parte,
  conflitos: InclusaoEmConflito[],
  inclusoes: readonly InclusaoEmConflito[],
): Escolha[] {
  const [antigas, novas, editadas] = documentos.map((documento) => entradas(documento, parte));
  return antigas.flatMap((antiga) => {
    return escolherVinculo(antiga, unica(novas, antiga.chave), unica(editadas, antiga.chave), {
      parte,
      conflitos,
      inclusoes,
    });
  });
}

function escolherVinculo(
  antiga: Entrada,
  nova: Entrada | undefined,
  editada: Entrada | undefined,
  estado: Estado,
): Escolha[] {
  if (!editada || !versoesDiferentes(antiga.vinculos, editada.vinculos)) return [];
  if (dependeDeInclusao(editada.vinculos, estado.inclusoes))
    return registrarConflito(antiga, estado);
  if (nova && !versoesDiferentes(editada.vinculos, nova.vinculos)) return [];
  if (nova && !versoesDiferentes(antiga.vinculos, nova.vinculos))
    return [{ parte: estado.parte, chave: antiga.chave, vinculos: editada.vinculos }];
  return registrarConflito(antiga, estado);
}

function registrarConflito(
  antiga: Entrada,
  estado: { parte: Parte; conflitos: InclusaoEmConflito[] },
): Escolha[] {
  estado.conflitos.push({ parte: estado.parte, chave: antiga.chave, nome: antiga.nome });
  return [];
}

function dependeDeInclusao(vinculos: Vinculos, inclusoes: readonly InclusaoEmConflito[]): boolean {
  return inclusoes.some((item) =>
    item.parte === 'fase'
      ? item.chave === vinculos.faseProdutoraChave
      : item.parte === 'etapa' &&
        (item.chave === vinculos.etapaProdutoraChave ||
          item.chave === vinculos.etapaDePreAnaliseChave),
  );
}

function aplicarVinculos<T extends Vinculos>(item: T, vinculos: Vinculos): T {
  let resultado = item;
  for (const campo of Object.keys(vinculos) as (keyof Vinculos)[])
    resultado = comCampo(resultado, campo, vinculos[campo] as T[typeof campo] | undefined);
  return resultado;
}

function aplicar(documento: Documento, lista: Escolha[]): Documento {
  if (lista.length === 0) return documento;
  const fases = documento.cronograma?.fases?.map((fase) => {
    const escolha = lista.find((item) => item.parte === 'fase' && item.chave === fase.chave);
    return escolha ? aplicarVinculos(fase, escolha.vinculos) : fase;
  });
  const cronograma = documento.cronograma && comCampo(documento.cronograma, 'fases', fases);
  return aplicarEtapasEFormularios(comCampo(documento, 'cronograma', cronograma), lista);
}

function aplicarEtapasEFormularios(documento: Documento, lista: Escolha[]): Documento {
  const etapas = documento.etapas?.map((etapa) => {
    const escolha = lista.find((item) => item.parte === 'etapa' && item.chave === etapa.chave);
    return escolha ? aplicarVinculos(etapa, escolha.vinculos) : etapa;
  });
  const formularios = documento.formularios?.map((formulario) => {
    const escolha = lista.find(
      (item) => item.parte === 'formulario' && item.chave === formulario.codigo,
    );
    return escolha ? aplicarVinculos(formulario, escolha.vinculos) : formulario;
  });
  return comCampo(comCampo(documento, 'etapas', etapas), 'formularios', formularios);
}

export function reaplicarEdicoesDaConferencia(
  base: Documento | undefined,
  nova: Documento,
  editado: Documento | null,
) {
  const conflitos: InclusaoEmConflito[] = [];
  if (!base || !editado) return { conflitos, aplicar: (documento: Documento) => documento };
  const documentos: [Documento, Documento, Documento] = [base, nova, editado];
  const inclusoes = reaplicarInclusoes(base, nova, editado).conflitos;
  const lista = (['fase', 'etapa', 'formulario'] as const).flatMap((parte) =>
    escolhas(documentos, parte, conflitos, inclusoes),
  );
  return { conflitos, aplicar: (documento: Documento) => aplicar(documento, lista) };
}

import { CaraterDaEtapa } from '@uniplus/shared-data/selecao';
import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoCronogramaFase,
  DocumentoDaConfiguracaoEtapa,
  DocumentoDaConfiguracaoFormulario,
  DocumentoDaConfiguracaoItemDeConferencia,
} from '@uniplus/shared-data/selecao';
import { novaChave } from '../../shared/chaves/chave-local';
import { chavesDoDocumento, chavesTomadas, type ReservasDeChaves } from '../chaves-tomadas';
import { comCampo } from './secao-do-documento';

type Etapa = DocumentoDaConfiguracaoEtapa;
type Fase = DocumentoDaConfiguracaoCronogramaFase;
type Formulario = DocumentoDaConfiguracaoFormulario;
type Banca = DocumentoDaConfiguracaoBanca;
type Item = DocumentoDaConfiguracaoItemDeConferencia;

export function definirFaseProdutoraDaConferencia(etapa: Etapa, chave: string | undefined): Etapa {
  const atual = chave === undefined ? etapa : comCampo(etapa, 'etapaProdutoraChave', undefined);
  return comCampo(atual, 'faseProdutoraChave', chave);
}

export function definirEtapaProdutoraDaConferencia(etapa: Etapa, chave: string | undefined): Etapa {
  const atual = chave === undefined ? etapa : comCampo(etapa, 'faseProdutoraChave', undefined);
  return comCampo(atual, 'etapaProdutoraChave', chave);
}

export function definirEtapaDePreAnalise<T extends Fase | Etapa>(
  parte: T,
  chave: string | undefined,
): T {
  return comCampo(parte, 'etapaDePreAnaliseChave', chave);
}

export function definirEtapaProdutoraDoFormulario(
  formulario: Formulario,
  chave: string | undefined,
): Formulario {
  return comCampo(formulario, 'etapaProdutoraChave', chave);
}

export function fasesCandidatasAProdutora(documento: DocumentoDaConfiguracao): readonly Fase[] {
  return documento.cronograma?.fases ?? [];
}

export function etapasCandidatasAProdutora(documento: DocumentoDaConfiguracao): readonly Etapa[] {
  return (documento.etapas ?? []).filter((etapa) => etapa.carater !== CaraterDaEtapa.CONFERENCIA);
}

export function etapasDeConferenciaCandidatas(
  documento: DocumentoDaConfiguracao,
): readonly Etapa[] {
  return (documento.etapas ?? []).filter((etapa) => etapa.carater === CaraterDaEtapa.CONFERENCIA);
}

export function formulariosCandidatos(documento: DocumentoDaConfiguracao): readonly Formulario[] {
  return documento.formularios ?? [];
}

export function incluirItemDeConferencia(
  documento: DocumentoDaConfiguracao,
  banca: Banca,
  texto: string,
  reservas: ReservasDeChaves,
): Banca {
  const tomadas = chavesTomadas(
    documento,
    [...chavesDoDocumento(documento), ...chavesDoDocumento(banca)],
    reservas,
  );
  const chave = novaChave({ tipo: 'item', nome: texto, tomadas });
  return { ...banca, itensDeConferencia: [...(banca.itensDeConferencia ?? []), { chave, texto }] };
}

export function alterarItemDeConferencia(
  banca: Banca,
  chave: string,
  alteracao: Partial<Omit<Item, 'chave'>>,
): Banca {
  const itens = (banca.itensDeConferencia ?? []).map((item) =>
    item.chave === chave ? atualizarItem(item, alteracao) : item,
  );
  return comCampo(banca, 'itensDeConferencia', itens);
}

function atualizarItem(item: Item, alteracao: Partial<Omit<Item, 'chave'>>): Item {
  const resultado = { ...item, ...alteracao };
  const modalidades = resultado.modalidadesDaConvocacao;
  return comCampo(
    resultado,
    'modalidadesDaConvocacao',
    modalidades === undefined ? undefined : [...new Set(modalidades)],
  );
}

export function retirarItemDeConferencia(banca: Banca, chave: string): Banca {
  return comCampo(
    banca,
    'itensDeConferencia',
    banca.itensDeConferencia?.filter((item) => item.chave !== chave),
  );
}

export function reordenarItemDeConferencia(banca: Banca, chave: string, posicao: number): Banca {
  const itens = [...(banca.itensDeConferencia ?? [])];
  const origem = itens.findIndex((item) => item.chave === chave);
  if (origem < 0 || posicao < 0 || posicao >= itens.length) return banca;
  const [item] = itens.splice(origem, 1);
  itens.splice(posicao, 0, item);
  return comCampo(banca, 'itensDeConferencia', itens);
}

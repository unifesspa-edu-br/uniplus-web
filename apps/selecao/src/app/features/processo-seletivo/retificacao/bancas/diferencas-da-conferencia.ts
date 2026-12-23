import type {
  DocumentoDaConfiguracao,
  DocumentoDaConfiguracaoBanca,
  DocumentoDaConfiguracaoItemDeConferencia,
} from '@uniplus/shared-data/selecao';
import type { DiferencaDasBancas, Parte } from './diferencas-das-bancas';
import { mesmoConteudo } from '../configuracao-preparada/mesmo-conteudo';
import { nomeDoFormulario } from '../nome-do-formulario';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';

type Documento = DocumentoDaConfiguracao;
type Item = DocumentoDaConfiguracaoItemDeConferencia;

export function diferencasDaConferencia(
  base: Documento,
  atual: Documento,
  partes: Parte[],
): DiferencaDasBancas[] {
  return [
    ...diferencasDasPartes(base, atual, partes),
    ...diferencasDosFormularios(base, atual, partes),
  ];
}
function parteDoDocumento(documento: Documento, parte: Parte) {
  return parte.tipo === 'fase'
    ? documento.cronograma?.fases?.find((fase) => fase.chave === parte.chave)
    : documento.etapas?.find((etapa) => etapa.chave === parte.chave);
}
function diferencasDasPartes(
  base: Documento,
  atual: Documento,
  partes: Parte[],
): DiferencaDasBancas[] {
  return partes.flatMap((parte) => diferencasDaParte(parte, base, atual));
}
function diferencasDaParte(parte: Parte, base: Documento, atual: Documento): DiferencaDasBancas[] {
  const antes = parteDoDocumento(base, parte);
  const depois = parteDoDocumento(atual, parte);
  if (!antes || !depois) return [];
  const alteracoes = vinculo(
    parte,
    antes.etapaDePreAnaliseChave,
    depois.etapaDePreAnaliseChave,
    atual,
  );
  return [...alteracoes, ...origem(parte, base, atual), ...itensDasBancas(parte, base, atual)];
}
function nomeDaEtapa(documento: Documento, chave?: string): string {
  if (!chave) return 'nenhuma';
  const etapa = documento.etapas?.find((item) => item.chave === chave);
  return etapa?.nome ?? etapa?.tipoEtapaNome ?? 'etapa indisponível';
}
function vinculo(
  parte: Parte,
  antes: string | undefined,
  depois: string | undefined,
  documento: Documento,
): DiferencaDasBancas[] {
  if (antes === depois) return [];
  const descricao = `Pré-análise, ${parte.nome}: de ${nomeDaEtapa(documento, antes)} para ${nomeDaEtapa(documento, depois)}`;
  return [{ parte, estado: 'vinculo', campos: [], descricao }];
}
function nomeDaOrigem(documento: Documento, fase?: string, etapa?: string): string {
  if (etapa) return nomeDaEtapa(documento, etapa);
  if (!fase) return 'nenhuma';
  return (
    documento.cronograma?.fases?.find((item) => item.chave === fase)?.tipoFaseNome ??
    'fase indisponível'
  );
}
function origem(parte: Parte, base: Documento, atual: Documento): DiferencaDasBancas[] {
  if (parte.tipo !== 'etapa') return [];
  const antes = base.etapas?.find((item) => item.chave === parte.chave);
  const depois = atual.etapas?.find((item) => item.chave === parte.chave);
  if (!antes || !depois) return [];
  if (
    antes.faseProdutoraChave === depois.faseProdutoraChave &&
    antes.etapaProdutoraChave === depois.etapaProdutoraChave
  )
    return [];
  const anterior = nomeDaOrigem(base, antes.faseProdutoraChave, antes.etapaProdutoraChave);
  const nova = nomeDaOrigem(atual, depois.faseProdutoraChave, depois.etapaProdutoraChave);
  const descricao = `Origem dos dados, ${parte.nome}: de ${anterior} para ${nova}`;
  return [{ parte, estado: 'origem', campos: [], descricao }];
}
function diferencasDosFormularios(
  base: Documento,
  atual: Documento,
  partes: Parte[],
): DiferencaDasBancas[] {
  return (atual.formularios ?? []).flatMap((formulario, posicao) => {
    const anterior = base.formularios?.find((item) => item.codigo === formulario.codigo);
    const parte = partes.find(
      (item) => item.tipo === 'fase' && item.chave === formulario.faseChave,
    );
    if (!anterior || !parte || anterior.etapaProdutoraChave === formulario.etapaProdutoraChave)
      return [];
    return [diferencaDoFormulario(parte, posicao, descricaoDoFormulario(base, atual, posicao))];
  });
}
function descricaoDoFormulario(base: Documento, atual: Documento, posicao: number): string {
  const formulario = atual.formularios?.[posicao];
  const anterior = base.formularios?.find((item) => item.codigo === formulario?.codigo);
  const antes = nomeDaEtapa(base, anterior?.etapaProdutoraChave);
  const depois = nomeDaEtapa(atual, formulario?.etapaProdutoraChave);
  return `${nomeDoFormulario(formulario?.titulo)} — etapa que produz os dados: de ${antes} para ${depois}`;
}
function diferencaDoFormulario(
  parte: Parte,
  posicao: number,
  descricao: string,
): DiferencaDasBancas {
  return { parte, estado: 'formulario', campos: [], posicaoDoFormulario: posicao, descricao };
}
function bancasDaParte(
  documento: Documento,
  parte: Parte,
): readonly DocumentoDaConfiguracaoBanca[] {
  return parte.tipo === 'fase'
    ? (documento.cronograma?.fases?.find((item) => item.chave === parte.chave)?.bancasRequeridas ??
        [])
    : (documento.etapas?.find((item) => item.chave === parte.chave)?.bancas ?? []);
}
function itensDasBancas(parte: Parte, base: Documento, atual: Documento): DiferencaDasBancas[] {
  return bancasDaParte(atual, parte).flatMap((banca) => {
    const anterior = bancasDaParte(base, parte).find((item) => item.chave === banca.chave);
    if (!anterior) return [];
    const antes = anterior.itensDeConferencia ?? [];
    const depois = banca.itensDeConferencia ?? [];
    return [...compararItens(parte, banca, antes, depois), ...ordem(parte, banca, antes, depois)];
  });
}
function compararItens(
  parte: Parte,
  banca: DocumentoDaConfiguracaoBanca,
  antes: readonly Item[],
  depois: readonly Item[],
): DiferencaDasBancas[] {
  const itens = reunirItens(antes, depois);
  return itens.flatMap((item) =>
    diferencaDoItem(parte, banca, {
      anterior: antes.find((valor) => valor.chave === item.chave),
      atual: depois.find((valor) => valor.chave === item.chave),
    }),
  );
}
function reunirItens(antes: readonly Item[], depois: readonly Item[]): readonly Item[] {
  return [
    ...depois,
    ...antes.filter((item) => !depois.some((atual) => atual.chave === item.chave)),
  ];
}
function diferencaDoItem(
  parte: Parte,
  banca: DocumentoDaConfiguracaoBanca,
  itens: { anterior?: Item; atual?: Item },
): DiferencaDasBancas[] {
  const { anterior, atual } = itens;
  const item = atual ?? anterior;
  if (!item) return [];
  const mudanca = mudancaDoItem(anterior, atual);
  if (!mudanca) return [];
  const estado = !anterior ? 'itemIncluido' : !atual ? 'itemRetirado' : 'itemAlterado';
  const descricao = `Item de conferência “${item.texto}”, ${parte.nome}: ${mudanca}`;
  const semEfeito = soTrocaAOrdemDasCondicoes(anterior, atual);
  return [{ parte, banca, estado, campos: [], itemChave: item.chave, descricao, semEfeito }];
}
function mudancaDoItem(anterior?: Item, atual?: Item): string {
  return !anterior ? 'incluído' : !atual ? 'retirado' : descricaoDaMudanca(anterior, atual);
}
function descricaoDaMudanca(antes: Item, depois: Item): string {
  const mudancas = [];
  if (antes.texto !== depois.texto)
    mudancas.push(`texto de “${antes.texto}” para “${depois.texto}”`);
  if (versoesDiferentes(antes.condicoes ?? null, depois.condicoes ?? null))
    mudancas.push('condições alteradas');
  return mudancas.join('; ');
}
/** O item continua com as mesmas condições em outra ordem, o que não muda a quem ele se aplica. */
function soTrocaAOrdemDasCondicoes(antes: Item | undefined, depois: Item | undefined): boolean {
  if (!antes?.condicoes?.length || !depois?.condicoes?.length) return false;
  const [anteriores, atuais] = [antes.condicoes, depois.condicoes].map((condicoes) =>
    condicoes.map((alternativa) =>
      alternativa.map(({ codigoDoDado, operador, valor }) => ({ codigoDoDado, operador, valor })),
    ),
  );
  return antes.texto === depois.texto && mesmoConteudo(anteriores, atuais, 'condicoes');
}
function chavesComuns(primeiros: readonly Item[], segundos: readonly Item[]): string[] {
  return primeiros
    .filter((item) => segundos.some((outro) => outro.chave === item.chave))
    .map((item) => item.chave);
}
function ordem(
  parte: Parte,
  banca: DocumentoDaConfiguracaoBanca,
  antes: readonly Item[],
  depois: readonly Item[],
): DiferencaDasBancas[] {
  if (JSON.stringify(chavesComuns(antes, depois)) === JSON.stringify(chavesComuns(depois, antes)))
    return [];
  const anterior = antes.map((item) => item.texto).join(', ');
  const atual = depois.map((item) => item.texto).join(', ');
  const descricao = `Ordem dos itens de conferência, ${parte.nome}: de ${anterior} para ${atual}`;
  return [{ parte, banca, estado: 'ordemDosItens', campos: [], descricao }];
}

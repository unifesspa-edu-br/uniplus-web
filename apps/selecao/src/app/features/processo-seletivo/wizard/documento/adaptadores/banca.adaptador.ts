import { lerInteiro } from '../../shared/ler-inteiro';
import { normalizarRegra } from '../../shared/deliberacao/regra-de-deliberacao';
import {
  ConsequenciaDoDescumprimentoCodigo,
  ModoDeDeliberacao,
  CriterioDaDeliberacao,
  DesempateDaDeliberacao,
  EncerramentoDaDeliberacao,
  ModoDaDeliberacao,
  SemUnanimidadeNaDeliberacao,
  type DocumentoDaConfiguracaoBanca,
  type DocumentoDaConfiguracaoRegraDeDeliberacao,
} from '@uniplus/shared-data/selecao';
import type { BancaDeclarada, BancaRequeridaDaFase } from '../../modelos/banca.models';
import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';
import { mudou } from '../mudou';
import { membroDoEnum } from '../membro-do-enum';
import { comCampo } from '../edicoes/secao-do-documento';
import { retirarComposicaoOposta } from '../edicoes/retirar-composicao-oposta';

type Banca = DocumentoDaConfiguracaoBanca;
type Regra = DocumentoDaConfiguracaoRegraDeDeliberacao;

function regraParaModelo(regra: Regra | undefined): RegraDeDeliberacaoDaBanca | null {
  const modo = membroDoEnum(ModoDeDeliberacao, regra?.modo ?? '');
  if (regra === undefined || modo === undefined) return null;
  return { modo, ...camposDaRegra(regra), rotulos: rotulosDaRegra(regra) };
}

function camposDaRegra(regra: Regra): Omit<RegraDeDeliberacaoDaBanca, 'modo' | 'rotulos'> {
  return {
    integrantes: String(regra.integrantes ?? ''),
    ...composicaoParaModelo(regra),
    suplentes: String(regra.suplentes ?? ''),
    quorum: String(regra.quorum ?? ''),
    criterio: regra.criterio ?? '',
    desempate: regra.desempate ?? '',
    encerramento: regra.encerramento ?? '',
    semUnanimidade: regra.semUnanimidade ?? '',
  };
}

function composicaoParaModelo(regra: Regra) {
  return {
    faixaDeIntegrantes: regra.faixaDeIntegrantes,
    temVicePresidente: regra.temVicePresidente,
    minimoDeIntegrantesExigido: regra.minimoDeIntegrantesExigido,
  };
}

function rotulosDaRegra(regra: Regra): RegraDeDeliberacaoDaBanca['rotulos'] {
  const campos = ['modo', 'criterio', 'desempate', 'encerramento', 'semUnanimidade'] as const;
  return Object.fromEntries(
    campos.flatMap((campo) => {
      const codigo = regra[campo];
      const rotulo = regra[`${campo}Rotulo`];
      return codigo !== undefined && rotulo !== undefined ? [[campo, { codigo, rotulo }]] : [];
    }),
  );
}

function consequenciaParaModelo(banca: Banca): BancaDeclarada['consequenciaDaAusencia'] {
  const codigo = membroDoEnum(
    ConsequenciaDoDescumprimentoCodigo,
    banca.consequenciaDaAusencia ?? '',
  );
  return codigo === undefined
    ? null
    : { codigo, rotulo: banca.consequenciaDaAusenciaRotulo ?? codigo };
}

export function bancaParaModelo(banca: Banca): BancaRequeridaDaFase {
  return {
    id: banca.id ?? null,
    identificadorLocal: banca.chave,
    tipoBancaId: banca.tipoBancaCodigo,
    consequenciaDaAusencia: consequenciaParaModelo(banca),
    regraDeDeliberacao: regraParaModelo(banca.regraDeDeliberacao),
    ...camposNovosParaModelo(banca),
    copiaDoTipo: null,
    categoriasDocumentoIds: banca.categoriasDocumentoCodigos ?? [],
  };
}

function camposNovosParaModelo(banca: Banca) {
  return {
    modalidadesDaConvocacao: banca.modalidadesDaConvocacao,
    limiteDeCadastrosPorAvaliador: banca.limiteDeCadastrosPorAvaliador,
    formaDeAtribuicaoAosAvaliadores: banca.formaDeAtribuicaoAosAvaliadores,
    formaDaSessao: banca.formaDaSessao,
    declaracaoDeParticipacao: banca.declaracaoDeParticipacao,
  };
}

function numero(texto: string): number | undefined {
  const valor = lerInteiro(texto);
  return Number.isNaN(valor) || valor > 2147483647 ? undefined : valor;
}

export function normalizarRegraDoDocumento(regra: Regra): Regra {
  const modelo = regraParaModelo(regra);
  return modelo ? regraParaDocumento(regra, normalizarRegra(modelo)) : regra;
}

function regraParaDocumento(atual: Regra, valor: RegraDeDeliberacaoDaBanca): Regra {
  const anterior = regraParaModelo(atual);
  let regra = atual;
  if (mudou(anterior?.modo, valor.modo))
    regra = comCampo(regra, 'modo', membroDoEnum(ModoDaDeliberacao, valor.modo));
  regra = numerosDaRegra(regra, valor, anterior);
  regra = composicaoDaRegra(regra, valor, anterior);
  if (mudou(anterior?.temVicePresidente, valor.temVicePresidente))
    regra = comCampo(regra, 'temVicePresidente', valor.temVicePresidente);
  return retirarRotulosAlterados(atual, escolhasDaRegra(regra, valor, anterior));
}

function numerosDaRegra(
  atual: Regra,
  valor: RegraDeDeliberacaoDaBanca,
  anterior: RegraDeDeliberacaoDaBanca | null,
): Regra {
  let regra = atual;
  for (const campo of ['integrantes', 'suplentes', 'quorum'] as const)
    if (
      mudou(anterior?.[campo], valor[campo]) &&
      (valor[campo] === '' || numero(valor[campo]) !== undefined)
    )
      regra = comCampo(regra, campo, numero(valor[campo]));
  return regra;
}

function composicaoDaRegra(
  regra: Regra,
  valor: RegraDeDeliberacaoDaBanca,
  anterior: RegraDeDeliberacaoDaBanca | null,
): Regra {
  let resultado = regra;
  if (mudou(anterior?.faixaDeIntegrantes, valor.faixaDeIntegrantes)) {
    resultado = comCampo(resultado, 'faixaDeIntegrantes', valor.faixaDeIntegrantes);
    if (valor.faixaDeIntegrantes)
      resultado = retirarComposicaoOposta(resultado, 'faixaDeIntegrantes');
  }
  if (mudou(anterior?.integrantes, valor.integrantes) && valor.integrantes !== '')
    resultado = retirarComposicaoOposta(resultado, 'integrantes');
  return resultado;
}

function retirarRotulosAlterados(anterior: Regra, atual: Regra): Regra {
  let resultado = atual;
  for (const campo of [
    'modo',
    'criterio',
    'desempate',
    'encerramento',
    'semUnanimidade',
  ] as const) {
    if (anterior[campo] !== atual[campo])
      resultado = comCampo(resultado, `${campo}Rotulo`, undefined);
  }
  return resultado;
}

function escolhasDaRegra(
  regra: Regra,
  valor: RegraDeDeliberacaoDaBanca,
  anterior: RegraDeDeliberacaoDaBanca | null,
): Regra {
  let nova = regra;
  if (mudou(anterior?.criterio, valor.criterio))
    nova = comCampo(nova, 'criterio', membroDoEnum(CriterioDaDeliberacao, valor.criterio));
  if (mudou(anterior?.desempate, valor.desempate))
    nova = comCampo(nova, 'desempate', membroDoEnum(DesempateDaDeliberacao, valor.desempate));
  return escolhasFinais(nova, valor, anterior);
}

function escolhasFinais(
  regra: Regra,
  valor: RegraDeDeliberacaoDaBanca,
  anterior: RegraDeDeliberacaoDaBanca | null,
): Regra {
  let nova = regra;
  if (mudou(anterior?.encerramento, valor.encerramento))
    nova = comCampo(
      nova,
      'encerramento',
      membroDoEnum(EncerramentoDaDeliberacao, valor.encerramento),
    );
  return escolhaSemUnanimidade(nova, valor, anterior);
}

function escolhaSemUnanimidade(
  regra: Regra,
  valor: RegraDeDeliberacaoDaBanca,
  anterior: RegraDeDeliberacaoDaBanca | null,
): Regra {
  if (!mudou(anterior?.semUnanimidade, valor.semUnanimidade)) return regra;
  return comCampo(
    regra,
    'semUnanimidade',
    membroDoEnum(SemUnanimidadeNaDeliberacao, valor.semUnanimidade),
  );
}

function comRegra(banca: Banca, valor: BancaDeclarada): Banca {
  if (valor.regraDeDeliberacao !== null)
    return comCampo(
      banca,
      'regraDeDeliberacao',
      regraParaDocumento(banca.regraDeDeliberacao ?? {}, valor.regraDeDeliberacao),
    );
  return regraParaModelo(banca.regraDeDeliberacao) === null
    ? banca
    : comCampo(banca, 'regraDeDeliberacao', undefined);
}

function comCategorias(banca: Banca, valor: BancaDeclarada): Banca {
  if (!('categoriasDocumentoIds' in valor) || !Array.isArray(valor.categoriasDocumentoIds))
    return banca;
  const categorias = valor.categoriasDocumentoIds as readonly string[];
  const anteriores = banca.categoriasDocumentoCodigos ?? [];
  return anteriores.length === categorias.length &&
    anteriores.every((item, indice) => item === categorias[indice])
    ? banca
    : comCampo(banca, 'categoriasDocumentoCodigos', categorias);
}

function retirarNomesDesatualizados(anterior: Banca, atual: Banca): Banca {
  let resultado = atual;
  const pares = [
    ['tipoBancaCodigo', 'tipoBancaNome'],
    ['categoriasDocumentoCodigos', 'categoriasDocumentoNomes'],
  ] as const;
  for (const [codigo, nome] of pares)
    if (anterior[codigo] !== atual[codigo]) resultado = comCampo(resultado, nome, undefined);
  return resultado;
}

export function bancaParaDocumento(atual: Banca, valor: BancaDeclarada): Banca {
  const anterior = bancaParaModelo(atual);
  let banca = atual;
  if (anterior.tipoBancaId !== valor.tipoBancaId)
    banca = { ...banca, tipoBancaCodigo: valor.tipoBancaId };
  if (anterior.consequenciaDaAusencia?.codigo !== valor.consequenciaDaAusencia?.codigo)
    banca = comCampo(
      banca,
      'consequenciaDaAusencia',
      valor.consequenciaDaAusencia?.codigo as Banca['consequenciaDaAusencia'],
    );
  banca = comCamposNovos(banca, valor);
  return retirarNomesDesatualizados(atual, comCategorias(comRegra(banca, valor), valor));
}

function comCamposNovos(banca: Banca, valor: BancaDeclarada): Banca {
  // Lista vazia significa nenhuma modalidade; ausência significa todas.
  let resultado = comCampo(banca, 'modalidadesDaConvocacao', valor.modalidadesDaConvocacao);
  for (const campo of [
    'limiteDeCadastrosPorAvaliador',
    'formaDeAtribuicaoAosAvaliadores',
    'formaDaSessao',
    'declaracaoDeParticipacao',
  ] as const) {
    if (mudou(banca[campo], valor[campo])) resultado = comCampo(resultado, campo, valor[campo]);
  }
  return resultado;
}

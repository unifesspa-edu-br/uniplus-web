import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';

type Documento = DocumentoDaConfiguracao;
type Parte = keyof Documento;

const PARTES: readonly [Parte, string][] = [
  ['identificacao', 'Identificação'],
  ['coleta', 'Coleta'],
  ['opcoesDeCurso', 'Opções de curso'],
  ['distribuicaoVagas', 'Distribuição de vagas'],
  ['ordemDeRemanejamento', 'Ordem de remanejamento'],
  ['taxaDeInscricao', 'Taxa de inscrição'],
  ['divulgacao', 'Divulgação'],
  ['classificacao', 'Classificação'],
  ['atendimento', 'Atendimento'],
  ['fada', 'Fator de atenuação'],
  ['importacao', 'Importação'],
  ['provaPresencial', 'Prova presencial'],
  ['cadastroDeReserva', 'Cadastro de reserva'],
  ['manifestacaoDeInteresse', 'Manifestação de interesse'],
];

const CAMPOS_DESCRITIVOS = [
  'id',
  'tipoFaseNome',
  'unidadeResponsavelNome',
  'unidadeResponsavelSigla',
  'modeloOrigemCodigo',
  'modeloOrigemNome',
];

function camposDaComparacao(valor: unknown): unknown {
  if (Array.isArray(valor)) return valor.map(camposDaComparacao);
  if (valor === null || typeof valor !== 'object') return valor;
  const campos = Object.entries(valor).filter(
    ([nome]) => !CAMPOS_DESCRITIVOS.includes(nome) && !nome.endsWith('Rotulo'),
  );
  return Object.fromEntries(campos.map(([nome, campo]) => [nome, camposDaComparacao(campo)]));
}

function diferente(anterior: unknown, recebido: unknown): boolean {
  return versoesDiferentes(camposDaComparacao(anterior), camposDaComparacao(recebido));
}

function alteradas<T>(
  base: readonly T[],
  preparada: readonly T[],
  chave: (item: T) => string,
): boolean {
  return preparada.some((item) => {
    const anterior = base.find((existente) => chave(existente) === chave(item));
    return anterior !== undefined && diferente(anterior, item);
  });
}

function locaisAlterados(base: Documento, preparada: Documento): string[] {
  return [
    ...(alteradas(
      base.cronograma?.fases ?? [],
      preparada.cronograma?.fases ?? [],
      (fase) => fase.chave,
    )
      ? ['Fases']
      : []),
    ...(alteradas(base.etapas ?? [], preparada.etapas ?? [], (etapa) => etapa.chave)
      ? ['Etapas']
      : []),
  ];
}

function documentosAlterados(base: Documento, preparada: Documento): string[] {
  const formularios = alteradas(
    base.formularios ?? [],
    preparada.formularios ?? [],
    (formulario) => formulario.codigo,
  );
  const exigencias = alteradas(
    base.documentosExigidos?.exigencias ?? [],
    preparada.documentosExigidos?.exigencias ?? [],
    (exigencia) => exigencia.chave,
  );
  return [...(formularios ? ['Formulários'] : []), ...(exigencias ? ['Exigências'] : [])];
}

export function partesDeixadasDeFora(base: Documento, preparada: Documento): string[] {
  const partes = PARTES.flatMap(([campo, nome]) =>
    preparada[campo] !== undefined && diferente(base[campo], preparada[campo]) ? [nome] : [],
  );
  return [...partes, ...locaisAlterados(base, preparada), ...documentosAlterados(base, preparada)];
}

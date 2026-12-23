import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { Inclusoes } from './partes-incorporadas';
import { semCamposSomenteDeLeitura } from './sem-campos-somente-de-leitura';
import { versoesDiferentes } from '../../wizard/shared/comparacao-de-versoes-do-processo';

type Documento = DocumentoDaConfiguracao;
type Parte = keyof Documento;

export const PARTES: readonly [Parte, string][] = [
  ['identificacao', 'Identificação'],
  ['coleta', 'Coleta'],
  ['opcoesDeCurso', 'Opções de curso'],
  ['distribuicaoVagas', 'Distribuição de vagas'],
  ['ordemDeRemanejamento', 'Ordem de remanejamento'],
  ['preenchimentoDasVagas', 'Preenchimento das vagas'],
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

function diferente(anterior: unknown, recebido: unknown): boolean {
  return versoesDiferentes(anterior, recebido);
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

function partesDescartadasDiferentes<T>(
  base: readonly T[],
  preparada: readonly T[],
  incluidas: readonly T[],
): boolean {
  return preparada.some(
    (item) => !incluidas.includes(item) && !base.some((antigo) => !diferente(antigo, item)),
  );
}

function regrasDeixadas(base: Documento, preparada: Documento, inclusoes: Inclusoes): boolean {
  return partesDescartadasDiferentes(
    base.documentosExigidos?.regrasDeComprovacao ?? [],
    preparada.documentosExigidos?.regrasDeComprovacao ?? [],
    inclusoes.regras,
  );
}

function motivosERegrasDeixados(
  base: Documento,
  preparada: Documento,
  inclusoes: Inclusoes,
): string[] {
  const motivos = partesDescartadasDiferentes(
    base.motivosDeDecisao ?? [],
    preparada.motivosDeDecisao ?? [],
    inclusoes.motivos,
  );
  return [
    ...(motivos ? ['Motivos de decisão'] : []),
    ...(regrasDeixadas(base, preparada, inclusoes) ? ['Regras de comprovação'] : []),
  ];
}

export function partesDeixadasDeFora(
  base: Documento,
  preparada: Documento,
  inclusoes: Inclusoes,
): string[] {
  const descartada = semCamposSomenteDeLeitura(semPartesIncluidas(preparada, inclusoes));
  base = semCamposSomenteDeLeitura(base);
  preparada = semCamposSomenteDeLeitura(preparada);
  return [
    ...camposAlterados(base, preparada),
    ...locaisAlterados(base, preparada),
    ...documentosAlterados(base, preparada),
    ...motivosERegrasDeixados(base, descartada, { ...inclusoes, motivos: [], regras: [] }),
  ];
}

function semPartesIncluidas(preparada: Documento, inclusoes: Inclusoes): Documento {
  return {
    ...preparada,
    motivosDeDecisao: preparada.motivosDeDecisao?.filter(
      (item) => !inclusoes.motivos.includes(item),
    ),
    documentosExigidos: {
      ...preparada.documentosExigidos,
      regrasDeComprovacao: preparada.documentosExigidos?.regrasDeComprovacao?.filter(
        (item) => !inclusoes.regras.includes(item),
      ),
    },
  };
}

function camposAlterados(base: Documento, preparada: Documento): string[] {
  return PARTES.flatMap(([campo, nome]) =>
    preparada[campo] !== undefined && diferente(base[campo], preparada[campo]) ? [nome] : [],
  );
}

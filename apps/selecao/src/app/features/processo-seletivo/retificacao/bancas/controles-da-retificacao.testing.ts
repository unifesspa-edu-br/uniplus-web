import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';

export function leituraComFaseEmAndamento() {
  const andamento = new Map([['fase', 'EM_ANDAMENTO']]);
  return {
    provide: LeituraDaVersaoVigente,
    useValue: {
      andamentoConhecido: (chave: string) => andamento.has(chave),
      faseConcluida: (chave: string) => andamento.get(chave) === 'CONCLUIDA',
    },
  };
}

export function comRecurso(
  documento: DocumentoDaConfiguracao,
  regraRecurso: object,
): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, regraRecurso }] },
  } as DocumentoDaConfiguracao;
}

export function comRegra(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO', regraDeDeliberacao: regra() };
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, bancasRequeridas: [banca] }] },
  } as DocumentoDaConfiguracao;
}

function regra() {
  return {
    modo: 'COLEGIADA_COM_VOTACAO',
    integrantes: 4,
    suplentes: 1,
    quorum: 2,
    desconhecido: { valor: 'guardado' },
  };
}

export const casosDosParametros = [
  ['prazoValor', 'prazo-interposicao-valor', '3', 3, 'input'],
  ['prazoUnidade', 'prazo-interposicao-unidade', 'DIAS', 'DIAS', 'change'],
  ['admiteInstanciaSuperior', 'superior-sim', '', true, 'click'],
  ['efeitoSuspensivo', 'efeito-opcao-SEM_EFEITO_SUSPENSIVO', '', 'SEM_EFEITO_SUSPENSIVO', 'click'],
  [
    'quemPodeRecorrer',
    'quem-pode-recorrer-opcao-TODOS_OS_PARTICIPANTES_DO_ATO',
    '',
    'TODOS_OS_PARTICIPANTES_DO_ATO',
    'click',
  ],
  ['formularioCodigo', 'formulario', 'formulario', 'formulario', 'change'],
  [
    'guardaDaVaga',
    'guarda-opcao-ATE_O_RESULTADO_DEFINITIVO',
    '',
    'ATE_O_RESULTADO_DEFINITIVO',
    'click',
  ],
  ['prazoSegundaInstanciaValor', 'prazo-segunda-valor', '5', 5, 'input'],
  ['prazoSegundaInstanciaUnidade', 'prazo-segunda-unidade', 'HORAS', 'HORAS', 'change'],
] as const;

export function comConsequencia(documento: DocumentoDaConfiguracao): DocumentoDaConfiguracao {
  const fase = documento.cronograma?.fases?.[0];
  const banca = {
    ...fase?.bancasRequeridas?.[0],
    chave: 'banca',
    tipoBancaCodigo: 'TIPO',
    consequenciaDaAusencia: 'RETIRA_A_MODALIDADE',
    consequenciaDaAusenciaRotulo: 'Rótulo antigo',
  };
  return {
    ...documento,
    cronograma: { ...documento.cronograma, fases: [{ ...fase, bancasRequeridas: [banca] }] },
  } as DocumentoDaConfiguracao;
}

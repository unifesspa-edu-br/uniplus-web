import { CausaDaPendenciaDoCalculoCodigo } from '@uniplus/shared-data/selecao';

/** O que a tela diz de cada causa que impede o cálculo; o nome e a descrição vêm do vocabulário. */
export interface CausaDaPendencia {
  /** O código com que o pedido de cálculo é recusado por esta causa. */
  readonly codigoDaRecusa: string;
  readonly listaVazia: string;
  /** O texto da linha sem edição do ENEM; `null` quando a causa nunca traz edição. */
  readonly linhaSemEdicao: string | null;
}

const EDICAO_NAO_INFORMADA = 'Edição não informada';

/** Completo sobre o código do contrato: causa nova não compila até ganhar texto. */
export const CAUSAS_DA_PENDENCIA: Readonly<
  Record<CausaDaPendenciaDoCalculoCodigo, CausaDaPendencia>
> = {
  [CausaDaPendenciaDoCalculoCodigo.CONFLITO_DO_INEP]: {
    codigoDaRecusa: 'uniplus.selecao.notas_do_enem.conflito_do_inep_pendente',
    listaVazia: 'Nenhuma inscrição com conflito do INEP sem decisão.',
    linhaSemEdicao: EDICAO_NAO_INFORMADA,
  },
  [CausaDaPendenciaDoCalculoCodigo.CONSULTA_AO_INEP_INCOMPLETA]: {
    codigoDaRecusa: 'uniplus.selecao.notas_do_enem.consulta_do_inep_incompleta',
    listaVazia: 'Nenhuma inscrição com a consulta ao INEP incompleta.',
    linhaSemEdicao: EDICAO_NAO_INFORMADA,
  },
  [CausaDaPendenciaDoCalculoCodigo.SEM_MODALIDADE]: {
    codigoDaRecusa: 'uniplus.selecao.classificacao.inscricao_sem_modalidade',
    listaVazia: 'Nenhuma inscrição sem modalidade de concorrência.',
    linhaSemEdicao: null,
  },
  [CausaDaPendenciaDoCalculoCodigo.NOTA_AUSENTE]: {
    codigoDaRecusa: 'uniplus.selecao.classificacao.nota_da_etapa_ausente',
    listaVazia: 'Nenhuma inscrição com nota ausente.',
    linhaSemEdicao: 'Sem nota em nenhuma edição do ENEM',
  },
  [CausaDaPendenciaDoCalculoCodigo.NOTA_DIVERGENTE]: {
    codigoDaRecusa: 'uniplus.selecao.classificacao.nota_diverge_dos_pesos_vigentes',
    listaVazia: 'Nenhuma inscrição com nota diferente dos pesos atuais.',
    linhaSemEdicao: EDICAO_NAO_INFORMADA,
  },
  [CausaDaPendenciaDoCalculoCodigo.DADO_DE_DESEMPATE_AUSENTE]: {
    codigoDaRecusa: 'uniplus.selecao.classificacao.dado_de_desempate_ausente',
    listaVazia:
      'Nenhuma inscrição sem dado de desempate. Essa pendência só aparece nos cursos em que ninguém tem outra pendência.',
    linhaSemEdicao: null,
  },
  [CausaDaPendenciaDoCalculoCodigo.SEM_CURSO_DA_LISTA_DE_ESPERA]: {
    codigoDaRecusa: 'uniplus.selecao.classificacao.curso_da_lista_de_espera_ausente',
    listaVazia:
      'Nenhuma inscrição sem o curso da lista de espera. Essa pendência só aparece quando não há outra pendência nem empate na última vaga de um curso.',
    linhaSemEdicao: null,
  },
  [CausaDaPendenciaDoCalculoCodigo.LINHAS_DO_INEP_ELIMINADAS]: {
    codigoDaRecusa: 'uniplus.selecao.notas_do_enem.linhas_do_inep_eliminadas',
    listaVazia: 'Nenhuma inscrição com todas as linhas do INEP eliminadas.',
    linhaSemEdicao: EDICAO_NAO_INFORMADA,
  },
};

const CAUSAS = Object.values(CausaDaPendenciaDoCalculoCodigo);

/** A causa do endereço (`?causa=`), ou `null` quando ausente ou desconhecida. */
export function causaDoEndereco(valor: unknown): CausaDaPendenciaDoCalculoCodigo | null {
  return CAUSAS.find((causa) => causa === valor) ?? null;
}

/** A causa de um código de recusa do cálculo, ou `null` quando a recusa não tem lista na tela. */
export function causaDaRecusaDoCalculo(codigo: string): CausaDaPendenciaDoCalculoCodigo | null {
  return CAUSAS.find((causa) => CAUSAS_DA_PENDENCIA[causa].codigoDaRecusa === codigo) ?? null;
}

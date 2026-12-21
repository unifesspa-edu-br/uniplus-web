import type { ControleDoRecurso } from './controle-do-recurso';

export const LEGENDA_DO_PRAZO_DE_INTERPOSICAO = 'Prazo de interposição';
export const LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA = 'Prazo para recorrer em 2ª instância';
export const ROTULO_DO_VALOR = 'Valor';
export const ROTULO_DA_UNIDADE = 'Unidade';
export const PUBLICACAO_DO_RECURSO_DA_ETAPA = 'Contra qual publicação';

function nomeDoPrazo(legenda: string, rotulo: string): string {
  return `${legenda} (${rotulo.toLowerCase()})`;
}

/** O nome que a tela dá a cada controle do recurso: os modelos da tela e o resumo da recusa leem esta tabela. */
export const NOME_DO_CONTROLE_DO_RECURSO: Readonly<Record<ControleDoRecurso, string>> = {
  regra: 'Regra de contagem',
  prazoValor: nomeDoPrazo(LEGENDA_DO_PRAZO_DE_INTERPOSICAO, ROTULO_DO_VALOR),
  prazoUnidade: nomeDoPrazo(LEGENDA_DO_PRAZO_DE_INTERPOSICAO, ROTULO_DA_UNIDADE),
  ancora: 'Publicação de que o prazo corre',
  admiteInstanciaSuperior: 'Admite instância superior?',
  efeitoSuspensivo: 'Efeito suspensivo na 1ª instância',
  quemPodeRecorrer: 'Quem pode recorrer',
  formularioCodigo: 'Formulário que o candidato preenche para recorrer',
  guardaDaVaga: 'Guarda da vaga em disputa',
  prazoSegundaInstanciaValor: nomeDoPrazo(LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA, ROTULO_DO_VALOR),
  prazoSegundaInstanciaUnidade: nomeDoPrazo(
    LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA,
    ROTULO_DA_UNIDADE,
  ),
};

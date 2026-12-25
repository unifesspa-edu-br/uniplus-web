import type { AnaliseComBancasDto, ParametrosDoRecursoDto } from '@uniplus/shared-data/selecao';

import {
  type ParametrosEmTexto,
  parametrosEmTexto,
} from '../../../processo-seletivo/wizard/shared/configuracao-do-recurso/leitura-dos-parametros';
import { parametrosDaLeitura } from '../../../processo-seletivo/wizard/shared/hidratacao/hidratacao-do-cronograma';
import {
  LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA,
  LEGENDA_DO_PRAZO_DE_INTERPOSICAO,
  NOME_DO_CONTROLE_DO_RECURSO,
} from '../../../processo-seletivo/wizard/shared/recusas/nome-do-controle-do-recurso';
import type { RegraDoEdital } from './descricao-das-regras';

/** Quem recorre e a guarda da vaga, só quando o edital os declara. */
function quemRecorreEAVaga(texto: ParametrosEmTexto): readonly string[] {
  return (['quemPodeRecorrer', 'guardaDaVaga'] as const).flatMap((controle) =>
    texto[controle] ? [`${NOME_DO_CONTROLE_DO_RECURSO[controle]}: ${texto[controle]}`] : [],
  );
}

function segundaInstancia(texto: ParametrosEmTexto): string {
  return texto.admiteInstanciaSuperior
    ? `${LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA}: ${texto.prazoDaSegundaInstancia}`
    : 'Não admite 2ª instância';
}

/** Os parâmetros de um recurso, como o edital os declara. */
function recursoEmTexto(termo: string, dto: ParametrosDoRecursoDto): RegraDoEdital {
  const { parametros, leitura } = parametrosDaLeitura(dto);
  const texto = parametrosEmTexto(parametros, leitura);
  return {
    termo,
    texto: `${LEGENDA_DO_PRAZO_DE_INTERPOSICAO}: ${texto.prazo}`,
    itens: [
      segundaInstancia(texto),
      `${NOME_DO_CONTROLE_DO_RECURSO.efeitoSuspensivo}: ${texto.efeitoSuspensivo}`,
      ...quemRecorreEAVaga(texto),
    ],
  };
}

/**
 * Os recursos da fase e da etapa. Sem regra, nada se diz: a ausência também acontece quando o
 * recurso é cuidado por outra unidade, e a tela não pode afirmar que não cabe.
 */
export function recursosDoEdital(
  { regraDeRecursoDaFase, regrasDeRecursoDaEtapa }: AnaliseComBancasDto,
  nomesDosAtos: ReadonlyMap<string, string>,
): readonly RegraDoEdital[] {
  const daFase = regraDeRecursoDaFase
    ? [recursoEmTexto('Recurso da fase', regraDeRecursoDaFase)]
    : [];
  const daEtapa = regrasDeRecursoDaEtapa.map(({ atoCodigo, parametros }) => {
    const ato = nomesDosAtos.get(atoCodigo) ?? atoCodigo;
    return recursoEmTexto(`Recurso da etapa contra ${ato}`, parametros);
  });
  return [...daFase, ...daEtapa];
}

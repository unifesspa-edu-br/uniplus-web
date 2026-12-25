import type { AnaliseComBancasDto, ParametrosDoRecursoDto } from '@uniplus/shared-data/selecao';

import { parametrosEmTexto } from '../../../processo-seletivo/wizard/shared/configuracao-do-recurso/leitura-dos-parametros';
import { parametrosDaLeitura } from '../../../processo-seletivo/wizard/shared/hidratacao/hidratacao-do-cronograma';
import {
  LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA,
  LEGENDA_DO_PRAZO_DE_INTERPOSICAO,
  NOME_DO_CONTROLE_DO_RECURSO,
} from '../../../processo-seletivo/wizard/shared/recusas/nome-do-controle-do-recurso';
import type { RegraDoEdital } from './descricao-das-regras';

/** O prazo, a 2ª instância e o efeito de um recurso, como o edital os declara. */
function recursoEmTexto(termo: string, dto: ParametrosDoRecursoDto): RegraDoEdital {
  const { parametros, leitura } = parametrosDaLeitura(dto);
  const texto = parametrosEmTexto(parametros, leitura);
  const segundaInstancia = texto.admiteInstanciaSuperior
    ? `${LEGENDA_DO_PRAZO_DA_SEGUNDA_INSTANCIA}: ${texto.prazoDaSegundaInstancia}`
    : 'Não admite 2ª instância';
  return {
    termo,
    texto: `${LEGENDA_DO_PRAZO_DE_INTERPOSICAO}: ${texto.prazo}`,
    itens: [
      segundaInstancia,
      `${NOME_DO_CONTROLE_DO_RECURSO.efeitoSuspensivo}: ${texto.efeitoSuspensivo}`,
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

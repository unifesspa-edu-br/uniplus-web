import { describe, expect, it } from 'vitest';

import { resolverDestinoDaRecusa } from './resumo-das-recusas-das-exigencias';
import { exigencia, rascunho, ID_RG } from './exigencias.testing';
import { regrasDeComprovacaoParaEnvio } from './gravacao-das-exigencias';

const PROCESSO = {
  faseIdPorCodigo: new Map([
    ['ISENCAO', 'fase-1'],
    ['AVALIACAO', 'fase-2'],
  ]),
  modalidadesOfertadas: [],
  etapaIdPorChave: new Map<string, string>(),
  formulariosPorFase: new Map([
    ['ISENCAO', ['INSCRICAO']],
    ['AVALIACAO', ['INSCRICAO']],
  ]),
};
const CAMPO = 'documento.requisitos.tamanhoMaximoBytes';

describe('Origem da exigência herdada', () => {
  it('identifica a linha herdada na fase acrescentada', () => {
    const exigencias = {
      ...rascunho(
        exigencia({ tipoDocumentoId: ID_RG, faseCodigo: 'ISENCAO', formularioCodigo: 'INSCRICAO' }),
      ),
      emTodasAsFases: [ID_RG],
    };
    const envio = regrasDeComprovacaoParaEnvio(exigencias, PROCESSO);
    const recusa = resolverDestinoDaRecusa(
      `regrasDeComprovacao[1].${CAMPO}`,
      envio.origens,
    ).identificacao;
    expect(recusa).toEqual({
      identificadorDaRegra: ID_RG,
      identificadorDaExigenciaDeOrigem: exigencias.regrasDeComprovacao[0].identificadorNoRascunho,
      faseCodigo: 'AVALIACAO',
      campo: CAMPO,
    });
  });
});

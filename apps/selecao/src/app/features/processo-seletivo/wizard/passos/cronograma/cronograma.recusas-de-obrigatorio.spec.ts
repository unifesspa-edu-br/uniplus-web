import { describe, expect, it } from 'vitest';

import { ID_AVALIACAO } from './cronograma.testing';

import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeRecusasDasFases } from './cronograma-recusas-das-fases.testing';

const OBRIGATORIO = 'uniplus.validacao.obrigatorio';
const RECUSADA_NOS_CAMPOS =
  'A gravação do cronograma foi recusada. A mensagem de cada recusa está no campo a que ela se refere.';

describe('CronogramaPassoComponent: texto obrigatório que o pedido não levou', () => {
  let comFases: ContextoDoCronograma['comFases'];
  let comEtapasEmFases: ContextoDoCronograma['comEtapasEmFases'];
  let recusarFases: AjudantesDeRecusasDasFases['recusarFases'];
  let declararRegraDeRecurso: AjudantesDeRecusasDasFases['declararRegraDeRecurso'];
  let bloco: AjudantesDeRecusasDasFases['bloco'];

  usarCronograma((tela) => {
    ({ comFases, comEtapasEmFases } = tela);
    ({ recusarFases, declararRegraDeRecurso, bloco } = new AjudantesDeRecusasDasFases(tela));
  });

  it('põe cada código de ato recusado junto da publicação dele, todas as recusas de uma vez', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);
    declararRegraDeRecurso();

    const resultado = await recusarFases([
      {
        field: 'fases[0].produtos[0].atoCodigo',
        code: OBRIGATORIO,
        message: 'Informe o código do ato da primeira publicação.',
      },
      {
        field: 'fases[0].produtos[1].atoCodigo',
        code: OBRIGATORIO,
        message: 'Informe o código do ato da segunda publicação.',
      },
    ]);

    expect(bloco('fase-AVALIACAO-produto-0-erro')).toContain('primeira publicação');
    expect(bloco('fase-AVALIACAO-produto-0-erro')).not.toContain('segunda publicação');
    expect(bloco('fase-AVALIACAO-produto-1-erro')).toContain('segunda publicação');
    expect(resultado.messages).toEqual([RECUSADA_NOS_CAMPOS]);
  });

  it('põe no recurso da fase a regra de contagem que o pedido não levou', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);
    declararRegraDeRecurso();

    const resultado = await recusarFases([
      {
        field: 'fases[0].regraRecurso.regraCodigo',
        code: OBRIGATORIO,
        message: 'Escolha a regra de contagem do prazo.',
      },
      {
        field: 'fases[0].regraRecurso.regraVersao',
        code: OBRIGATORIO,
        message: 'Informe a versão da regra.',
      },
    ]);

    expect(bloco('fase-AVALIACAO-recusa-recurso-regra')).toContain('Escolha a regra');
    expect(bloco('fase-AVALIACAO-recusa-recurso-regra')).toContain('Informe a versão');
    expect(resultado.messages).toEqual([RECUSADA_NOS_CAMPOS]);
  });

  it('soma as recusas de publicação e de regra de recurso, cada uma no seu campo', async () => {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);
    declararRegraDeRecurso();

    const resultado = await recusarFases([
      { field: 'fases[0].produtos[0].atoCodigo', code: OBRIGATORIO, message: 'Falta o ato.' },
      { field: 'fases[0].regraRecurso.regraCodigo', code: OBRIGATORIO, message: 'Falta a regra.' },
      { field: 'fases[0].regraRecurso.prazoValor', code: OBRIGATORIO, message: 'Falta o prazo.' },
    ]);

    expect(bloco('fase-AVALIACAO-produto-0-erro')).toContain('Falta o ato.');
    expect(bloco('fase-AVALIACAO-recusa-recurso-regra')).toContain('Falta a regra.');
    expect(
      document.querySelector('[id$="prazo-interposicao-recusas-valor"]')?.textContent,
    ).toContain('Falta o prazo.');
    expect(resultado.messages).toEqual([RECUSADA_NOS_CAMPOS]);
  });
});

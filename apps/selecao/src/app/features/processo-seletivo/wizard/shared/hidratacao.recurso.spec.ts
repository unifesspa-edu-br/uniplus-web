import { UnidadePrazoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import {
  PARAMETROS_DO_RECURSO,
  RECURSO_DA_FASE,
  etapaDoServidor,
  faseDoServidor,
  recursoDaEtapaDoServidor,
} from './cronograma-do-servidor.testing';
import { umaLeituraDoRecurso } from './configuracao-do-recurso/parametros-do-recurso.testing';
import { hidratarDraft } from './hidratacao';
import { COM_CRONOGRAMA, DRAFT, dtoComCronograma } from './hidratacao.testing';

const UNIDADE = { codigo: UnidadePrazoCodigo.DIAS_UTEIS, rotulo: 'Dias úteis' };

/** Os nomes que a leitura devolve aos códigos dos parâmetros de `PARAMETROS_DO_RECURSO`. */
const ROTULOS_LIDOS = {
  prazoUnidade: 'Dias úteis',
  prazoSegundaInstanciaUnidade: 'Dias úteis',
  efeitoSuspensivo: 'Sem efeito suspensivo',
  quemPodeRecorrer: 'Cada candidato, contra o próprio resultado',
  guardaDaVaga: 'Guarda a vaga até o resultado definitivo',
};

/** Os parâmetros de `PARAMETROS_DO_RECURSO` como a tela os edita, pelo código. */
const PARAMETROS_LIDOS = {
  prazoValor: '2',
  prazoUnidade: 'DIAS_UTEIS',
  admiteInstanciaSuperior: true,
  prazoSegundaInstanciaValor: '3',
  prazoSegundaInstanciaUnidade: 'DIAS_UTEIS',
  efeitoSuspensivo: 'SEM_EFEITO_SUSPENSIVO',
  quemPodeRecorrer: 'CADA_UM_CONTRA_O_PROPRIO_RESULTADO',
  formularioCodigo: '',
  guardaDaVaga: 'ATE_O_RESULTADO_DEFINITIVO',
};

/** O recurso da etapa de `recursoDaEtapaDoServidor`, com o Id dado, como a tela o recebe. */
const RECURSO_DA_ETAPA_LIDO = {
  id: 'recurso-lido',
  regraCodigo: 'RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO',
  regraVersao: 'v1',
  atoAncoraCodigo: 'RESULTADO_PRELIMINAR',
  ...PARAMETROS_LIDOS,
  leitura: umaLeituraDoRecurso({ rotulos: ROTULOS_LIDOS }),
  procedimentos: [],
};

/** A regra de recurso de `RECURSO_DA_FASE` como a tela a recebe; sem o hash da referência. */
const REGRA_DA_FASE_LIDA = {
  regraCodigo: 'RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO',
  regraVersao: 'v1',
  atoAncoraCodigo: 'RESULTADO_HOMOLOGACAO',
  ...PARAMETROS_LIDOS,
  leitura: umaLeituraDoRecurso({ rotulos: ROTULOS_LIDOS }),
  procedimentos: [],
};

/** Os nomes lidos quando a leitura traz efeito e guarda que o vocabulário não conhece. */
const ROTULOS_DO_FUTURO = {
  ...ROTULOS_LIDOS,
  efeitoSuspensivo: 'Efeito do futuro',
  guardaDaVaga: 'Guarda do futuro',
};

/** A regra lida sem instância superior, com o prazo da 2ª dado e a marca de que a leitura o trouxe. */
function regraLidaSemASegundaInstancia(valor: string, unidade: string, marcada: boolean) {
  const rotulos = {
    ...ROTULOS_LIDOS,
    prazoSegundaInstanciaUnidade: unidade === '' ? undefined : 'Dias úteis',
  };
  return {
    ...REGRA_DA_FASE_LIDA,
    admiteInstanciaSuperior: false,
    prazoSegundaInstanciaValor: valor,
    prazoSegundaInstanciaUnidade: unidade,
    leitura: umaLeituraDoRecurso({ rotulos, prazoDaSegundaInstanciaSemInstanciaSuperior: marcada }),
  };
}

function comParametros(parcial: Partial<typeof PARAMETROS_DO_RECURSO>) {
  return { ...RECURSO_DA_FASE, parametros: { ...PARAMETROS_DO_RECURSO, ...parcial } };
}

function regraDaFaseDe(dto: ReturnType<typeof dtoComCronograma>) {
  return hidratarDraft(DRAFT, dto).cronograma.fases[0]?.regraRecurso;
}

/** A regra de recurso da fase como a tela a recebe depois de ler os parâmetros que o servidor deu. */
function regraDaFaseLidaCom(parcial: Partial<typeof PARAMETROS_DO_RECURSO>) {
  return regraDaFaseDe(
    dtoComCronograma({
      cronogramaFases: [faseDoServidor({ publicacoes: { regraRecurso: comParametros(parcial) } })],
      etapas: [],
    }),
  );
}

/** Os recursos da etapa como a tela os recebe, a partir do recurso que o servidor devolve. */
function recursosDaEtapaLidos(recurso: ReturnType<typeof recursoDaEtapaDoServidor>) {
  const dto = dtoComCronograma({
    cronogramaFases: [],
    etapas: [etapaDoServidor({ publicacoes: { recursos: [recurso] } })],
  });
  return hidratarDraft(DRAFT, dto).cronograma.etapas[0]?.recursos;
}

const SEM_A_SEGUNDA_INSTANCIA = { admiteInstanciaSuperior: false } as const;

describe('hidratarDraft — recurso da fase', () => {
  /**
   * O hash da referência não volta ao rascunho: o servidor o recompõe do
   * catálogo, e uma cópia aqui envelheceria sozinha.
   */
  it('projeta a regra de recurso sem carregar o hash da referência', () => {
    expect(regraDaFaseDe(COM_CRONOGRAMA)).toEqual(REGRA_DA_FASE_LIDA);
  });

  it('preserva a declaração de instância superior que o servidor devolveu', () => {
    expect(regraDaFaseLidaCom(SEM_A_SEGUNDA_INSTANCIA)).toEqual(
      regraLidaSemASegundaInstancia('3', 'DIAS_UTEIS', true),
    );
  });

  /**
   * A leitura devolve a identidade da publicação; a gravação recebe o código do
   * tipo de ato. Sem cruzar os dois pelos produtos da fase, a gravação seguinte
   * sairia sem a publicação de que o prazo corre — recusada — ou com um código que
   * aponta para outra publicação, mudando o início do prazo sem ninguém perceber.
   */
  it('reconstrói o código da publicação de que o prazo corre, cruzando-a com os produtos da fase', () => {
    expect(regraDaFaseDe(COM_CRONOGRAMA)).toEqual(REGRA_DA_FASE_LIDA);
  });

  /**
   * Nenhum produto da fase corresponde à publicação de que o prazo corre. Inventar
   * um código elegeria uma publicação em silêncio; devolver vazio deixa a ausência
   * visível, e é ela que a conferência do cronograma cobra antes de qualquer gravação.
   */
  it('devolve vazia a publicação de que o prazo corre quando ela não está entre os produtos da fase', () => {
    const semOProduto = dtoComCronograma({
      cronogramaFases: [faseDoServidor({ publicacoes: { produtos: [] } })],
      etapas: [],
    });

    expect(regraDaFaseDe(semOProduto)).toEqual({ ...REGRA_DA_FASE_LIDA, atoAncoraCodigo: '' });
  });

  it('projeta os parâmetros do recurso pelo código, com o nome que a API deu a cada um', () => {
    expect(regraDaFaseDe(COM_CRONOGRAMA)).toEqual(REGRA_DA_FASE_LIDA);
  });

  it('projeta o prazo da 2ª instância ausente como campos vazios', () => {
    const regra = regraDaFaseLidaCom({
      ...SEM_A_SEGUNDA_INSTANCIA,
      prazoSegundaInstanciaValor: null,
      prazoSegundaInstanciaUnidade: null,
    });

    expect(regra).toEqual(regraLidaSemASegundaInstancia('', '', false));
  });

  it('marca a leitura quando o recurso sem instância superior traz só o valor do prazo da 2ª', () => {
    const regra = regraDaFaseLidaCom({
      ...SEM_A_SEGUNDA_INSTANCIA,
      prazoSegundaInstanciaUnidade: null,
    });

    expect(regra).toEqual(regraLidaSemASegundaInstancia('3', '', true));
  });

  it('marca a leitura quando o recurso sem instância superior traz só a unidade do prazo da 2ª', () => {
    const regra = regraDaFaseLidaCom({
      ...SEM_A_SEGUNDA_INSTANCIA,
      prazoSegundaInstanciaValor: null,
    });

    expect(regra).toEqual(regraLidaSemASegundaInstancia('', 'DIAS_UTEIS', true));
  });

  it('marca a leitura quando o recurso sem instância superior traz o prazo da 2ª inteiro', () => {
    const regra = regraDaFaseLidaCom({
      ...SEM_A_SEGUNDA_INSTANCIA,
      prazoSegundaInstanciaUnidade: UNIDADE,
    });

    expect(regra).toEqual(regraLidaSemASegundaInstancia('3', 'DIAS_UTEIS', true));
  });

  it('lê o código de efeito e de guarda que o vocabulário atual não conhece, sem trocá-lo', () => {
    const regra = regraDaFaseLidaCom({
      efeitoSuspensivo: { codigo: 'efeitoDoFuturo' as never, rotulo: 'Efeito do futuro' },
      guardaDaVaga: { codigo: 'guardaDoFuturo' as never, rotulo: 'Guarda do futuro' },
    });

    expect(regra).toEqual({
      ...REGRA_DA_FASE_LIDA,
      efeitoSuspensivo: 'efeitoDoFuturo',
      guardaDaVaga: 'guardaDoFuturo',
      leitura: umaLeituraDoRecurso({ rotulos: ROTULOS_DO_FUTURO }),
    });
  });
});

describe('hidratarDraft — recursos da etapa', () => {
  it('lê o formulário indicado no recurso da etapa', () => {
    const lido = recursoDaEtapaDoServidor();
    const recurso = {
      ...lido,
      parametros: { ...lido.parametros, formularioCodigo: 'RECURSO_NOTAS' },
    };
    expect(recursosDaEtapaLidos(recurso)).toEqual([
      { ...RECURSO_DA_ETAPA_LIDO, id: lido.id, formularioCodigo: 'RECURSO_NOTAS' },
    ]);
  });
  it('projeta os parâmetros do recurso da etapa do mesmo jeito que os da fase', () => {
    const lido = recursoDaEtapaDoServidor();

    expect(recursosDaEtapaLidos(lido)).toEqual([{ ...RECURSO_DA_ETAPA_LIDO, id: lido.id }]);
  });

  it('lê o recurso da etapa inteiro, com o Id que a recusa da publicação cita', () => {
    const recursos = recursosDaEtapaLidos(recursoDaEtapaDoServidor({ id: 'recurso-lido' }));

    expect(recursos).toEqual([RECURSO_DA_ETAPA_LIDO]);
  });
});

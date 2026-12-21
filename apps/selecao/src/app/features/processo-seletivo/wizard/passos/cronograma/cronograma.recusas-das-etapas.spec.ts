import { UnidadePrazoCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, describe, expect, it } from 'vitest';

import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { PAGINAS_DE_ERRO } from './cronograma-recusas-das-fases.testing';
import { ID_AVALIACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDeRecusasDasEtapas,
  recusaDaEtapa,
} from './cronograma-recusas-das-etapas.testing';

describe('CronogramaPassoComponent: recusas das etapas no campo', () => {
  let cronograma: ContextoDoCronograma['cronograma'];
  let expansao: ContextoDoCronograma['expansao'];
  let comEtapasEmFases: ContextoDoCronograma['comEtapasEmFases'];
  let nativo: ContextoDoCronograma['nativo'];
  let detectar: ContextoDoCronograma['detectar'];
  let comFases: ContextoDoCronograma['comFases'];
  let proximoPasso: ContextoDoCronograma['proximoPasso'];
  let recusarEtapas: AjudantesDeRecusasDasEtapas['recusarEtapas'];
  let bloco: AjudantesDeRecusasDasEtapas['bloco'];

  usarCronograma((tela) => {
    ({ cronograma, expansao, nativo, detectar, comFases, comEtapasEmFases, proximoPasso } = tela);
    ({ recusarEtapas, bloco } = new AjudantesDeRecusasDasEtapas(tela));
  });

  /** Uma etapa de nota com um recurso válido, fechada: a recusa é que a abre. */
  function etapaFechadaComRecurso(): void {
    comFases(ID_AVALIACAO);
    comEtapasEmFases(['AVALIACAO']);
    cronograma.etapas.at(0).controls.produtos.setValue([PRELIMINAR_DO_RECURSO]);
    cronograma.etapas.at(0).controls.recursos.setValue([umRecursoDaEtapa()]);
    expansao.alternarFase(0);
    detectar();
  }

  afterEach(() => nativo.remove());

  const focoDepoisDeRecusar = async (...campos: string[]): Promise<string | undefined> => {
    document.body.append(nativo);
    await recusarEtapas(campos.map((campo) => recusaDaEtapa(campo)));
    await proximoPasso();
    detectar();
    return document.activeElement?.id;
  };

  it('abre a etapa fechada que recebeu a recusa e mostra a mensagem sob o campo', async () => {
    etapaFechadaComRecurso();
    expect(expansao.etapaAberta(0)).toBe(false);

    await recusarEtapas([recusaDaEtapa('etapas[0].notaMaxima', 'A nota máxima não serve.')]);

    expect(expansao.etapaAberta(0)).toBe(true);
    expect(bloco('cr-etapa-nota-maxima-erro-0')).toContain('A nota máxima não serve.');
    expect(bloco('cr-etapa-nota-maxima-erro-0')).toContain('uniplus.selecao.etapa_processo');
  });

  it('leva ao suporte o código e o identificador do pedido que a API recusou', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([recusaDaEtapa('etapas[0].notaMaxima')]);

    expect(resultado.referenciaAoSuporte).toEqual({
      origem: 'servidor',
      codigoDoErro: 'uniplus.validacao',
      identificadorDoPedido: '00000000000000000000000000000009',
    });
  });

  it('descreve só pelo campo o que o campo recusou, e não pelas recusas dos outros', async () => {
    etapaFechadaComRecurso();

    await recusarEtapas([recusaDaEtapa('etapas[0].notaMaxima')]);

    const maxima = nativo.querySelector('#cr-etapa-nota-maxima-0');
    const minima = nativo.querySelector('#cr-etapa-nota-0');
    expect(maxima?.getAttribute('aria-invalid')).toBe('true');
    expect(maxima?.getAttribute('aria-describedby')).toBe('cr-etapa-nota-maxima-erro-0');
    expect(minima?.getAttribute('aria-invalid')).not.toBe('true');
    expect(minima?.getAttribute('aria-describedby') ?? '').not.toContain('cr-etapa-nota-maxima');
  });

  it('abre a etapa e marca as notas recusadas sem focar a primeira', async () => {
    etapaFechadaComRecurso();

    const foco = await focoDepoisDeRecusar('etapas[0].notaMaxima', 'etapas[0].notaMinima');

    expect(expansao.etapaAberta(0)).toBe(true);
    expect(invalido('cr-etapa-nota-maxima-0')).toBe('true');
    expect(descricaoDe('cr-etapa-nota-maxima-0')).toContain('cr-etapa-nota-maxima-erro-0');
    expect(bloco('cr-etapa-nota-maxima-erro-0')).toContain('Recusa de etapas[0].notaMaxima.');
    expect(bloco('cr-etapa-nota-maxima-erro-0')).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe('cr-etapa-nota-maxima-0');
  });

  it('abre o bloco dos recursos e marca o prazo recusado sem focá-lo', async () => {
    etapaFechadaComRecurso();
    expect(expansao.blocoAberto(0, 'recursos')).toBe(false);

    const foco = await focoDepoisDeRecusar('etapas[0].recursos[0].prazoValor');

    expect(expansao.blocoAberto(0, 'recursos')).toBe(true);
    expect(invalido(ID_VALOR)).toBe('true');
    expect(descricaoDe(ID_VALOR)).toContain(RECUSAS_DO_VALOR);
    expect(bloco(RECUSAS_DO_VALOR)).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe(ID_VALOR);
    expect(bloco('cr-rec-0-0-prazo-interposicao-recusas-valor')).toContain(
      'Recusa de etapas[0].recursos[0].prazoValor.',
    );
  });

  const invalido = (id: string) => nativo.querySelector(`#${id}`)?.getAttribute('aria-invalid');
  const descricaoDe = (id: string) =>
    nativo.querySelector(`#${id}`)?.getAttribute('aria-describedby') ?? '';

  const ID_VALOR = 'cr-rec-0-0-prazo-interposicao-valor';
  const ID_UNIDADE = 'cr-rec-0-0-prazo-interposicao-unidade';
  const RECUSAS_DO_VALOR = 'cr-rec-0-0-prazo-interposicao-recusas-valor';
  const RECUSAS_DA_UNIDADE = 'cr-rec-0-0-prazo-interposicao-recusas-unidade';

  it.each([
    {
      campo: 'prazoValor',
      recusado: ID_VALOR,
      recusa: RECUSAS_DO_VALOR,
      par: ID_UNIDADE,
      recusaDoPar: RECUSAS_DA_UNIDADE,
    },
    {
      campo: 'prazoUnidade',
      recusado: ID_UNIDADE,
      recusa: RECUSAS_DA_UNIDADE,
      par: ID_VALOR,
      recusaDoPar: RECUSAS_DO_VALOR,
    },
  ])(
    'marca e descreve só o controle recusado ($campo), e não o do par',
    async ({ campo, recusado, recusa, par, recusaDoPar }) => {
      etapaFechadaComRecurso();

      await recusarEtapas([recusaDaEtapa(`etapas[0].recursos[0].${campo}`)]);

      expect(invalido(recusado)).toBe('true');
      expect(descricaoDe(recusado)).toContain(recusa);
      expect(invalido(par)).not.toBe('true');
      expect(descricaoDe(par)).not.toContain(recusa);
      expect(bloco(recusaDoPar)).toBeNull();
    },
  );

  it('reúne a recusa dos parâmetros no bloco do recurso, com o botão que leva ao campo', async () => {
    etapaFechadaComRecurso();

    await recusarEtapas([recusaDaEtapa('etapas[0].recursos[0].prazoValor', 'Prazo recusado.')]);

    expect(bloco('cr-rec-recusas-0-0')).toContain('Prazo recusado.');
    expect(nativo.querySelectorAll('#cr-rec-recusas-0-0 button')).toHaveLength(1);
  });

  it('descreve o prazo da 2ª instância controle a controle', async () => {
    etapaFechadaComRecurso();
    cronograma.etapas.at(0).controls.recursos.setValue([
      umRecursoDaEtapa({
        admiteInstanciaSuperior: true,
        prazoSegundaInstanciaValor: '3',
        prazoSegundaInstanciaUnidade: UnidadePrazoCodigo.DIAS_UTEIS,
      }),
    ]);
    detectar();

    await recusarEtapas([recusaDaEtapa('etapas[0].recursos[0].prazoSegundaInstanciaUnidade')]);

    expect(invalido('cr-rec-0-0-prazo-segunda-unidade')).toBe('true');
    expect(invalido('cr-rec-0-0-prazo-segunda-valor')).not.toBe('true');
  });

  it('abre os recursos e marca a unidade recusada sem focá-la', async () => {
    etapaFechadaComRecurso();

    const foco = await focoDepoisDeRecusar('etapas[0].recursos[0].prazoUnidade');

    expect(expansao.blocoAberto(0, 'recursos')).toBe(true);
    expect(invalido(ID_UNIDADE)).toBe('true');
    expect(descricaoDe(ID_UNIDADE)).toContain(RECUSAS_DA_UNIDADE);
    expect(bloco(RECUSAS_DA_UNIDADE)).toContain('Recusa de etapas[0].recursos[0].prazoUnidade.');
    expect(bloco(RECUSAS_DA_UNIDADE)).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe(ID_UNIDADE);
  });

  it('marca a regra de consolidação recusada sem focar a primeira opção', async () => {
    etapaFechadaComRecurso();
    cronograma.etapas.at(0).controls.formaDeAvaliacao.setValue('HUMANA');
    detectar();
    expansao.abrirEtapas([0]);
    detectar();
    const primeira = nativo.querySelector('input[name="cr-etapa-regra-0"]');

    const foco = await focoDepoisDeRecusar('etapas[0].regraConsolidacao');

    expect(primeira).not.toBeNull();
    expect(expansao.etapaAberta(0)).toBe(true);
    expect(primeira?.getAttribute('aria-invalid')).toBe('true');
    expect(primeira?.closest('fieldset')?.getAttribute('aria-describedby')).toContain(
      'cr-etapa-regra-erro-0',
    );
    expect(bloco('cr-etapa-regra-erro-0')).toContain('Recusa de etapas[0].regraConsolidacao.');
    expect(bloco('cr-etapa-regra-erro-0')).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe(primeira?.id);
  });

  it('leva ao resumo a recusa do campo que a etapa não conhece, com mensagem, código e página', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([recusaDaEtapa('etapas[0].id', 'Etapa recusada.')]);

    expect(resultado.messages).toEqual([
      `Etapa 1: Etapa recusada. (código uniplus.selecao.etapa_processo.carater_obrigatorio; entenda a recusa em ${PAGINAS_DE_ERRO}uniplus.selecao.etapa_processo.carater_obrigatorio)`,
    ]);
    expect(nativo.querySelector('#cr-etapa-recusas-0')).toBeNull();
  });

  it('leva ao resumo a recusa do campo que o recurso não conhece', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([
      recusaDaEtapa('etapas[0].recursos[0].campoQueNaoExiste'),
    ]);

    expect(resultado.messages).toHaveLength(1);
    expect(bloco('cr-rec-recusa-recurso-0-0')).toBeNull();
  });

  it('abre os recursos e mostra a recusa do recurso inteiro sem focar o bloco', async () => {
    etapaFechadaComRecurso();

    const foco = await focoDepoisDeRecusar('etapas[0].recursos[0]');

    expect(expansao.blocoAberto(0, 'recursos')).toBe(true);
    expect(bloco('cr-rec-recusa-recurso-0-0')).toContain('Recusa de etapas[0].recursos[0].');
    expect(bloco('cr-rec-recusa-recurso-0-0')).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe('cr-rec-recusa-recurso-0-0');
  });

  it('mostra no topo da etapa o campo dela que não tem controle na tela', async () => {
    etapaFechadaComRecurso();

    const foco = await focoDepoisDeRecusar('etapas[0].peso');

    expect(bloco('cr-etapa-recusas-0')).toContain('Recusa de etapas[0].peso.');
    expect(expansao.etapaAberta(0)).toBe(true);
    expect(bloco('cr-etapa-recusas-0')).toContain('uniplus.selecao.etapa_processo');
    expect(foco).not.toBe('cr-etapa-recusas-0');
  });

  it('leva ao resumo a recusa do recurso que a etapa não tem, com mensagem e código', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([
      recusaDaEtapa('etapas[0].recursos[5].prazoValor', 'Prazo recusado.'),
    ]);

    expect(resultado.messages).toEqual([
      `Etapa 1 — Recurso 6 — Prazo de interposição (valor): Prazo recusado. (código uniplus.selecao.etapa_processo.carater_obrigatorio; entenda a recusa em ${PAGINAS_DE_ERRO}uniplus.selecao.etapa_processo.carater_obrigatorio)`,
    ]);
  });

  it('leva ao resumo a recusa da etapa que não existe mais no formulário', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([recusaDaEtapa('etapas[3].notaMaxima')]);

    expect(resultado.messages).toHaveLength(1);
    expect(resultado.messages?.[0]).toContain('etapa_processo.carater_obrigatorio');
  });

  it('leva ao resumo a recusa do campo que a etapa não mostra mais', async () => {
    etapaFechadaComRecurso();

    const resultado = await recusarEtapas([recusaDaEtapa('etapas[0].passoDoLancamento')]);

    expect(nativo.querySelector('#cr-etapa-passo-0')).toBeNull();
    expect(resultado.messages).toHaveLength(1);
    expect(resultado.messages?.[0]).toContain('Recusa de etapas[0].passoDoLancamento.');
  });

  it('mostra no resumo a causa que encontrou seu campo', async () => {
    etapaFechadaComRecurso();

    const causa = recusaDaEtapa('etapas[0].notaMaxima');
    const resultado = await recusarEtapas([causa]);

    expect(resultado.valid).toBe(false);
    expect(resultado.messages).toEqual([
      `Etapa 1 — Nota máxima: ${causa.message} (código ${causa.code}; entenda a recusa em ${PAGINAS_DE_ERRO}${causa.code})`,
    ]);
  });
});

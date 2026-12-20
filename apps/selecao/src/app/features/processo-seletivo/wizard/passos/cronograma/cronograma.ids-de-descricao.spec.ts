import type { FormGroup } from '@angular/forms';
import { describe, expect, it } from 'vitest';

import type { EtapaForm } from './cronograma-form';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeRecusasDasEtapas } from './cronograma-recusas-das-etapas.testing';
import { AjudantesDeUnidades, ID_CGA } from './cronograma-unidades.testing';
import { ID_AVALIACAO, ID_INSCRICAO } from './cronograma.testing';

describe('CronogramaPassoComponent: ids que descrevem os campos', () => {
  let expansao: ContextoDoCronograma['expansao'];
  let edicao: ContextoDoCronograma['edicao'];
  let cronograma: ContextoDoCronograma['cronograma'];
  let detectar: ContextoDoCronograma['detectar'];
  let nativo: ContextoDoCronograma['nativo'];
  let comFases: ContextoDoCronograma['comFases'];
  let comEtapasEmFases: ContextoDoCronograma['comEtapasEmFases'];
  let recusarEtapas: AjudantesDeRecusasDasEtapas['recusarEtapas'];
  let comUnidadesNoCadastro: AjudantesDeUnidades['comUnidadesNoCadastro'];
  let unidadeDoSelect: AjudantesDeUnidades['unidadeDoSelect'];

  usarCronograma((tela) => {
    ({ expansao, edicao, cronograma, detectar, nativo, comFases, comEtapasEmFases } = tela);
    ({ recusarEtapas } = new AjudantesDeRecusasDasEtapas(tela));
    ({ comUnidadesNoCadastro, unidadeDoSelect } = new AjudantesDeUnidades(tela));
  });

  const atributoDe = (elemento: Element | null | undefined): string | null => {
    expect(elemento).toBeTruthy();
    return elemento?.getAttribute('aria-describedby') ?? null;
  };
  const descricaoDe = (seletor: string): string | null => atributoDe(nativo.querySelector(seletor));
  const grupoDe = (idDaAjuda: string): string | null =>
    atributoDe(nativo.querySelector(`#${idDaAjuda}`)?.closest('fieldset'));

  describe('a unidade responsável da fase', () => {
    function abrirFase(): void {
      comUnidadesNoCadastro();
      comFases(ID_INSCRICAO);
      expansao.alternarFase(0);
      detectar();
    }

    it('cita só a dica quando a fase tem unidade', () => {
      abrirFase();
      cronograma.fases.at(0).controls.unidadeResponsavelId.setValue(ID_CGA);
      detectar();
      expect(unidadeDoSelect(0).getAttribute('aria-describedby')).toBe('cr-unidade-dica-0');
    });

    it('cita a dica e depois o erro quando a fase está sem unidade', () => {
      abrirFase();
      expect(unidadeDoSelect(0).getAttribute('aria-describedby')).toBe(
        'cr-unidade-dica-0 cr-unidade-erro-0',
      );
    });
  });

  describe('a etapa com itens de avaliação', () => {
    function etapaComNota(): FormGroup<EtapaForm> {
      comFases(ID_AVALIACAO);
      comEtapasEmFases(['AVALIACAO']);
      expansao.alternarFase(0);
      expansao.alternarEtapa(0);
      const etapa = cronograma.etapas.at(0);
      edicao.escolherCarater(etapa, 'CLASSIFICATORIA');
      etapa.controls.notaMaxima.setValue('10');
      detectar();
      return etapa;
    }
    const clicar = (seletor: string): void => {
      nativo.querySelector<HTMLElement>(seletor)?.click();
      detectar();
    };
    const digitar = (seletor: string, valor: string): void => {
      const campo = nativo.querySelector<HTMLInputElement>(seletor);
      if (campo === null) throw new Error(`campo ausente: ${seletor}`);
      campo.value = valor;
      campo.dispatchEvent(new Event('input'));
      detectar();
    };
    const recusar = (campo: string): Promise<unknown> =>
      recusarEtapas([
        {
          field: campo,
          code: 'uniplus.selecao.etapa_processo.escala_sem_itens',
          message: 'Campo recusado.',
        },
      ]);

    it('cita só a ajuda dos itens quando a soma serve e não há recusa', () => {
      etapaComNota();
      expect(grupoDe('cr-etapa-0-itens-ajuda')).toBe('cr-etapa-0-itens-ajuda');
    });

    it('cita a ajuda e depois o erro da soma quando ela difere da nota máxima', () => {
      etapaComNota();
      clicar('#cr-etapa-0-item-acrescentar');
      digitar('#cr-etapa-0-item-0-pontuacao', '4');
      expect(grupoDe('cr-etapa-0-itens-ajuda')).toBe('cr-etapa-0-itens-ajuda cr-etapa-0-soma-erro');
    });

    it('cita a ajuda e depois o erro da lista quando o servidor recusa os itens', async () => {
      etapaComNota();
      clicar('#cr-etapa-0-item-acrescentar');
      digitar('#cr-etapa-0-item-0-rotulo', 'Clareza');
      digitar('#cr-etapa-0-item-0-pontuacao', '10');
      await recusar('etapas[0].itensDeAvaliacao');
      expect(grupoDe('cr-etapa-0-itens-ajuda')).toBe(
        'cr-etapa-0-itens-ajuda cr-etapa-0-itens-erro',
      );
    });

    it('cita a ajuda da escala e depois o erro dela quando o servidor a recusa', async () => {
      etapaComNota();
      clicar('input[name="cr-etapa-forma-0"][value="HUMANA"]');
      clicar('#cr-etapa-0-item-acrescentar');
      digitar('#cr-etapa-0-item-0-rotulo', 'Clareza');
      digitar('#cr-etapa-0-item-0-pontuacao', '10');
      clicar('#cr-etapa-0-nivel-acrescentar + button');
      expect(grupoDe('cr-etapa-0-escala-ajuda')).toBe('cr-etapa-0-escala-ajuda');
      await recusar('etapas[0].escalaDeAtendimento');
      expect(grupoDe('cr-etapa-0-escala-ajuda')).toBe(
        'cr-etapa-0-escala-ajuda cr-etapa-0-escala-erro',
      );
    });

    it('cita a ajuda do passo e depois o erro dele quando o servidor o recusa', async () => {
      const etapa = etapaComNota();
      clicar('input[name="cr-etapa-forma-0"][value="HUMANA"]');
      etapa.controls.passoDoLancamento.setValue('0,5');
      detectar();
      expect(descricaoDe('#cr-etapa-passo-0')).toBe('cr-etapa-passo-ajuda-0');
      await recusar('etapas[0].passoDoLancamento');
      expect(descricaoDe('#cr-etapa-passo-0')).toBe('cr-etapa-passo-ajuda-0 cr-etapa-passo-erro-0');
    });
  });
});

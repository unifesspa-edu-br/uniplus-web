import { describe, expect, it } from 'vitest';

import { PRELIMINAR_DO_RECURSO, umRecursoDaEtapa } from '../../shared/etapa-do-cronograma.testing';
import { ID_AVALIACAO, PROCESSO_ID, ROTA_ETAPAS, ROTA_FASES } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import { AjudantesDeRecusasDasEtapas } from './cronograma-recusas-das-etapas.testing';

const PUBLICACAO = 'cr-rec-ato-0-0';
const ERRO = 'cr-rec-recusa-ancora-0-0';
const DICA = 'cr-rec-ato-dica-0-0';
const FALTA = 'cr-rec-ato-erro-0-0';
const OBRIGATORIA = 'Informe o resultado preliminar da etapa de cuja divulgação o prazo corre.';

describe('CronogramaPassoComponent: publicação de que o recurso da etapa corre', () => {
  let tela: ContextoDoCronograma;
  let ajudantes: AjudantesDeRecusasDasEtapas;

  usarCronograma((contexto) => {
    tela = contexto;
    ajudantes = new AjudantesDeRecusasDasEtapas(contexto);
  });

  function recursoAberto(produtos = [PRELIMINAR_DO_RECURSO], atoAncoraCodigo = ''): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    const etapa = tela.cronograma.etapas.at(0);
    etapa.controls.produtos.setValue(produtos);
    etapa.controls.recursos.setValue([umRecursoDaEtapa({ atoAncoraCodigo })]);
    tela.expansao.abrirFases([0]);
    tela.expansao.abrirEtapas([0]);
    tela.expansao.abrirBloco(0, 'recursos');
    tela.detectar();
  }

  const select = () => tela.nativo.querySelector<HTMLSelectElement>(`#${PUBLICACAO}`);
  const descritoPor = () => select()?.getAttribute('aria-describedby')?.split(' ') ?? [];
  const recusaObrigatoria = (field: string) => ({
    field,
    code: 'uniplus.validacao.obrigatorio',
    message: OBRIGATORIA,
  });

  it('não envia o recurso sem publicação e diz a falta no resumo e junto ao select', async () => {
    recursoAberto();
    tela.cronograma.etapas.at(0).controls.nome.setValue('Prova escrita');
    tela.store.processoSeletivoId.set(PROCESSO_ID);

    const resultado = await tela.componente.persistir();
    tela.detectar();

    tela.controller.expectNone(ROTA_FASES);
    tela.controller.expectNone(ROTA_ETAPAS);
    expect(resultado.messages).toContain(
      'Escolha contra qual publicação corre o recurso da etapa "Prova escrita".',
    );
    expect(ajudantes.bloco(FALTA)).toBe('Escolha contra qual publicação o recurso corre.');
    expect(select()?.getAttribute('aria-invalid')).toBe('true');
    expect(descritoPor()).toEqual([FALTA]);
  });

  it('mostra junto ao select a recusa obrigatória que a API ainda der à publicação', async () => {
    recursoAberto(undefined, PRELIMINAR_DO_RECURSO.atoCodigo);

    await ajudantes.recusarEtapas([recusaObrigatoria('etapas[0].recursos[0].atoAncoraCodigo')]);

    expect(ajudantes.bloco(ERRO)).toContain(OBRIGATORIA);
    expect(select()?.getAttribute('aria-invalid')).toBe('true');
    expect(descritoPor()).toEqual([ERRO]);
  });

  it('sem resultado preliminar na etapa, liga ao select a dica e a falta', () => {
    recursoAberto([]);

    expect(ajudantes.bloco(DICA)).toContain('Esta etapa ainda não publica resultado preliminar');
    expect(descritoPor()).toEqual([DICA, FALTA]);
  });

  it('com resultado preliminar na etapa, não liga a dica que não aparece', () => {
    recursoAberto(undefined, PRELIMINAR_DO_RECURSO.atoCodigo);

    expect(ajudantes.bloco(DICA)).toBeNull();
    expect(select()?.getAttribute('aria-describedby')).toBeNull();
  });

  it('não marca o select pela recusa a outro controle do recurso', async () => {
    recursoAberto(undefined, PRELIMINAR_DO_RECURSO.atoCodigo);

    await ajudantes.recusarEtapas([
      { field: 'etapas[0].recursos[0].prazoValor', code: 'c', message: 'Prazo recusado.' },
    ]);

    expect(select()?.getAttribute('aria-invalid')).toBeNull();
    expect(select()?.getAttribute('aria-describedby')).toBeNull();
    expect(
      tela.nativo
        .querySelector('#cr-rec-0-0-prazo-interposicao-valor')
        ?.getAttribute('aria-invalid'),
    ).toBe('true');
  });

  it('marca inválido o grupo do efeito suspensivo que a API recusou', async () => {
    recursoAberto(undefined, PRELIMINAR_DO_RECURSO.atoCodigo);

    await ajudantes.recusarEtapas([
      { field: 'etapas[0].recursos[0].efeitoSuspensivo', code: 'c', message: 'Efeito recusado.' },
    ]);

    const grupo = tela.nativo.querySelector('#cr-rec-0-0-efeito-grupo');
    expect(grupo?.getAttribute('aria-invalid')).toBe('true');
  });
});

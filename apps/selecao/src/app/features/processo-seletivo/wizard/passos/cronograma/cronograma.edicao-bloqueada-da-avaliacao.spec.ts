import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO, REGRAS_CONSOLIDACAO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Escolhas de avaliação indisponíveis', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrirEtapa(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.edicao.escolherFormaDeAvaliacao(tela.cronograma.etapas.at(0), 'HUMANA');
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
  }

  function grupos(): HTMLFieldSetElement[] {
    return ['Forma de avaliação', 'Regra de consolidação das notas'].map((nome) => {
      const grupo = [...tela.nativo.querySelectorAll('fieldset')].find(
        (elemento) => elemento.querySelector('legend')?.textContent?.trim() === nome,
      );
      if (!grupo) throw new Error(`Grupo ausente: ${nome}`);
      return grupo;
    });
  }

  function bloquearComRegra() {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    const regra = REGRAS_CONSOLIDACAO[0];
    tela.edicao.escolherRegraDeConsolidacao(etapa, regra.codigo, regra.versao);
    tela.store.salvando.set(true);
    tela.detectar();
    return { etapa, regra, versao: tela.cronograma.versao() };
  }

  it.each(['motivo-da-acao-em-andamento', 'aviso-de-gravacao-sem-resposta'])(
    'mostra o motivo %s e desabilita as escolhas',
    (motivo) => {
      abrirEtapa();
      tela.motivoAtual.set(motivo);
      tela.store.salvando.set(true);
      tela.detectar();
      for (const grupo of grupos()) {
        expect(grupo.getAttribute('aria-describedby')).toContain(motivo);
        const radios = [...grupo.querySelectorAll('input[type="radio"]')] as HTMLInputElement[];
        expect(radios.length).toBeGreaterThan(0);
        expect(radios.every((radio) => radio.disabled)).toBe(true);
      }
    },
  );

  it('não mostra o motivo quando a edição está liberada', () => {
    abrirEtapa();
    tela.motivoAtual.set('motivo-da-acao-em-andamento');
    tela.detectar();
    for (const grupo of grupos()) {
      expect(grupo.getAttribute('aria-describedby') ?? '').not.toContain(
        'motivo-da-acao-em-andamento',
      );
    }
  });

  it('mantém a forma e a regra quando a edição está bloqueada', () => {
    const { etapa, regra, versao } = bloquearComRegra();
    tela.edicao.escolherFormaDeAvaliacao(etapa, 'OBJETIVA');
    expect(etapa.controls.formaDeAvaliacao.value).toBe('HUMANA');
    expect(etapa.controls.regraConsolidacaoCodigo.value).toBe(regra.codigo);
    expect(etapa.controls.regraConsolidacaoVersao.value).toBe(regra.versao);
    expect(tela.cronograma.versao()).toBe(versao);
  });

  it('mantém a regra e a forma quando a edição está bloqueada', () => {
    const { etapa, regra, versao } = bloquearComRegra();
    const outra = REGRAS_CONSOLIDACAO[1];
    tela.edicao.escolherRegraDeConsolidacao(etapa, outra.codigo, outra.versao);
    expect(etapa.controls.formaDeAvaliacao.value).toBe('HUMANA');
    expect(etapa.controls.regraConsolidacaoCodigo.value).toBe(regra.codigo);
    expect(etapa.controls.regraConsolidacaoVersao.value).toBe(regra.versao);
    expect(tela.cronograma.versao()).toBe(versao);
  });

  it('altera a forma e a regra quando a edição está liberada', () => {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    const regra = REGRAS_CONSOLIDACAO[0];
    tela.edicao.escolherRegraDeConsolidacao(etapa, regra.codigo, regra.versao);
    expect(etapa.controls.regraConsolidacaoCodigo.value).toBe(regra.codigo);
    expect(etapa.controls.regraConsolidacaoVersao.value).toBe(regra.versao);
    tela.edicao.escolherFormaDeAvaliacao(etapa, 'OBJETIVA');
    expect(etapa.controls.formaDeAvaliacao.value).toBe('OBJETIVA');
    expect(etapa.controls.regraConsolidacaoCodigo.value).toBe('');
    expect(etapa.controls.regraConsolidacaoVersao.value).toBe('');
  });
});

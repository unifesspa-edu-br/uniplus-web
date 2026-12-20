import { CaraterEtapaCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';
import { ID_AVALIACAO, TIPO_ETAPA_NOTA_ENEM, TIPO_ETAPA_SO_ELIMINA } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';

describe('Seletores da etapa indisponíveis com motivo', () => {
  let tela: ContextoDoCronograma;
  usarCronograma((contexto) => {
    tela = contexto;
  });

  function abrirEtapa(): void {
    tela.comFases(ID_AVALIACAO);
    tela.comEtapasEmFases(['AVALIACAO']);
    tela.expansao.alternarFase(0);
    tela.expansao.alternarEtapa(0);
    tela.detectar();
  }

  function motivo(valor: string): void {
    tela.motivoAtual.set(valor);
  }

  function seletores(): HTMLSelectElement[] {
    return ['#cr-etapa-tipo-0', '#cr-etapa-carater-0'].map((seletor) => {
      const elemento = tela.nativo.querySelector<HTMLSelectElement>(seletor);
      if (elemento === null) throw new Error(`Seletor ausente: ${seletor}`);
      return elemento;
    });
  }

  it.each(['motivo-da-acao-em-andamento', 'aviso-de-gravacao-sem-resposta'])(
    'mostra o motivo %s no grupo dos seletores indisponíveis',
    (aviso) => {
      abrirEtapa();
      motivo(aviso);
      tela.store.salvando.set(true);
      tela.detectar();
      expect(tela.nativo.querySelector('#cr-etapa-corpo-0')?.getAttribute('aria-describedby')).toBe(
        aviso,
      );
      for (const seletor of seletores()) {
        expect(seletor.disabled).toBe(true);
        expect(seletor.getAttribute('aria-describedby') ?? '').not.toContain(aviso);
      }
    },
  );

  it('mostra o motivo no grupo e a nota do ENEM junto ao tipo', () => {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA_NOTA_ENEM);
    motivo('aviso-de-gravacao-sem-resposta');
    tela.store.salvando.set(true);
    tela.detectar();
    const descricao = seletores()[0].getAttribute('aria-describedby');
    expect(descricao).toContain('cr-etapa-enem-0');
    expect(descricao).not.toContain('aviso-de-gravacao-sem-resposta');
    expect(tela.nativo.querySelector('#cr-etapa-corpo-0')?.getAttribute('aria-describedby')).toBe(
      'aviso-de-gravacao-sem-resposta',
    );
  });

  it('mostra os seletores disponíveis sem motivo quando a edição está liberada', () => {
    abrirEtapa();
    motivo('motivo-da-acao-em-andamento');
    tela.detectar();
    for (const seletor of seletores()) {
      expect(seletor.disabled).toBe(false);
      expect(seletor.getAttribute('aria-describedby') ?? '').not.toContain(
        'motivo-da-acao-em-andamento',
      );
    }
  });

  it('mantém o tipo da etapa quando a edição está bloqueada', () => {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    const tipo = etapa.controls.tipoEtapaOrigemId.value;
    tela.store.salvando.set(true);
    tela.detectar();
    const versao = tela.cronograma.versao();
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA_NOTA_ENEM);
    expect(etapa.controls.tipoEtapaOrigemId.value).toBe(tipo);
    expect(tela.cronograma.versao()).toBe(versao);
  });

  it('mantém o caráter da etapa quando a edição está bloqueada', () => {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA_NOTA_ENEM);
    tela.edicao.escolherCarater(etapa, CaraterEtapaCodigo.CLASSIFICATORIA);
    tela.store.salvando.set(true);
    tela.detectar();
    const versao = tela.cronograma.versao();
    tela.edicao.escolherCarater(etapa, CaraterEtapaCodigo.AMBAS);
    expect(etapa.controls.carater.value).toBe(CaraterEtapaCodigo.CLASSIFICATORIA);
    expect(tela.cronograma.versao()).toBe(versao);
  });

  it('troca o tipo e elimina o peso ao escolher caráter eliminatório', () => {
    abrirEtapa();
    const etapa = tela.cronograma.etapas.at(0);
    etapa.controls.peso.setValue('3');
    tela.edicao.escolherTipoEtapa(etapa, TIPO_ETAPA_SO_ELIMINA);
    tela.edicao.escolherCarater(etapa, CaraterEtapaCodigo.ELIMINATORIA);
    expect(etapa.controls.carater.value).toBe(CaraterEtapaCodigo.ELIMINATORIA);
    expect(etapa.controls.peso.value).toBe('');
    expect(etapa.controls.tipoEtapaOrigemId.value).toBe(TIPO_ETAPA_SO_ELIMINA);
  });
});

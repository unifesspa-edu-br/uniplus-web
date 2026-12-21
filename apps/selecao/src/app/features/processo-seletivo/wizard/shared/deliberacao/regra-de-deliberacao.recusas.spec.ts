import { proverVocabulariosDaDeliberacao } from './regra-de-deliberacao.testing';
import { ENCERRAMENTOS } from './regra-de-deliberacao.testing';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { fornecerVocabulariosDaRegra } from './vocabularios-da-regra.testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { umaBancaRequeridaDaFase } from '../bancas/banca-declarada.testing';
import { recusasDasBancas } from '../bancas/recusas-das-bancas';
import { umaFaseDoCronograma } from '../fase-do-cronograma.testing';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { RecusasDoServidorNasFases } from '../../passos/cronograma/servicos/recusas-do-servidor-nas-fases.service';
import { SEM_RECUSAS_DA_PUBLICACAO } from '../../passos/cronograma/servicos/recusas-da-publicacao-no-cronograma.testing';
import type { RecusaOrdenada } from '../recusas/ordem-das-recusas';
import type { RecusasDaBancaPorCampo } from './recusas-da-regra';
import { RegraDeDeliberacaoComponent } from './regra-de-deliberacao.component';
import { COLEGIADA, comRegra } from './regra-de-deliberacao.testing';
import type { RegraDeDeliberacaoDaBanca } from '../../modelos/deliberacao.models';

const ID = 'banca';
const RECUSA_DA_FAIXA = {
  campo: 'fases[0].bancasRequeridas[0].regraDeDeliberacao.faixaDeIntegrantes',
  codigo: 'uniplus.validacao',
  mensagem: 'Confira a faixa.',
  pagina: null,
  ordem: 0,
  identificadores: [],
};

function recusa(campo: string, mensagem: string, aConferir = false): RecusaOrdenada {
  return {
    campo: `bancas.banca-1.${campo}`,
    codigo:
      {
        quorum: 'uniplus.selecao.banca.quorum_fora_do_intervalo',
        criterio: 'uniplus.selecao.banca.criterio_obrigatorio',
        desempate: 'uniplus.selecao.banca.desempate_nao_se_aplica',
        regra: 'uniplus.selecao.banca.regra_de_deliberacao_obrigatoria',
        semUnanimidade: 'uniplus.selecao.banca.sem_unanimidade_nao_se_aplica',
      }[campo] ?? 'uniplus.validacao',
    mensagem,
    pagina: null,
    ordem: 0,
    resposta: 1,
    origem: 'gravacao',
    aConferir,
  };
}

describe('RegraDeDeliberacaoComponent: recusas do servidor', () => {
  let fixture: ComponentFixture<RegraDeDeliberacaoComponent>;
  const nativo = () => fixture.nativeElement as HTMLElement;
  const elemento = (id: string) => nativo().querySelector<HTMLElement>(`#${ID}-${id}`);
  const exibe = (
    regra: RegraDeDeliberacaoDaBanca | null,
    recusas: RecusasDaBancaPorCampo,
    erros: Record<string, string> = {},
  ) => {
    fixture.componentRef.setInput('regra', regra);
    fixture.componentRef.setInput('recusas', recusas);
    fixture.componentRef.setInput('erros', erros);
    fixture.detectChanges();
  };

  function recusasDaFaixaDeIntegrantesDevolvidasParaABanca(): RecusasDaBancaPorCampo {
    const banca = umaBancaRequeridaDaFase({ identificadorLocal: 'banca-1' });
    const fase = umaFaseDoCronograma({ tipoFaseId: 'fase-a', bancasRequeridas: [banca] });
    TestBed.inject(ProcessoSeletivoStore).patchObjectSection('cronograma', { fases: [fase] });
    const servico = TestBed.inject(RecusasDoServidorNasFases);
    servico.registrar(1, [fase], [RECUSA_DA_FAIXA], () => true);
    return (
      recusasDasBancas(servico.recusasDaFase('fase-a'), 'bancasRequeridas', [
        banca,
      ]).porControle.get('banca-1') ?? {}
    );
  }

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      providers: [
        fornecerVocabulariosDaRegra(),
        proverVocabulariosDaDeliberacao(),
        ProcessoSeletivoStore,
        RecusasDoServidorNasFases,
        SEM_RECUSAS_DA_PUBLICACAO,
      ],
      imports: [RegraDeDeliberacaoComponent],
    }).compileComponents();
    fixture = TestBed.createComponent(RegraDeDeliberacaoComponent);
    fixture.componentRef.setInput('idBase', ID);
  });

  it('mostra a recusa ativa sob o controle, com mensagem e código, e marca só ele', () => {
    exibe(COLEGIADA, { quorum: [recusa('quorum', 'Quórum fora do intervalo.')] });

    const bloco = elemento('quorum-recusas');
    expect(bloco?.textContent).toContain('Quórum fora do intervalo.');
    expect(bloco?.textContent).toContain('uniplus.selecao.banca.quorum_fora_do_intervalo');
    expect(bloco?.getAttribute('tabindex')).toBe('-1');
    expect(elemento('quorum')?.getAttribute('aria-invalid')).toBe('true');
    expect(elemento('quorum')?.getAttribute('aria-describedby')).toBe(`${ID}-quorum-recusas`);
    expect(elemento('criterio')?.getAttribute('aria-invalid')).toBeNull();
    expect(elemento('criterio-recusas')).toBeNull();
  });

  it('não repete a recusa do servidor como erro da tela nem lhe dá o papel de alerta', () => {
    exibe(COLEGIADA, { quorum: [recusa('quorum', 'Do servidor.')] }, { quorum: 'Da tela.' });

    expect(elemento('quorum-erro')).toBeNull();
    expect(nativo().textContent).not.toContain('Da tela.');
    expect(nativo().querySelector('[role="alert"]')).toBeNull();
  });

  it('mostra a recusa a conferir com a nota, sem marcar o controle, e o erro da tela volta', () => {
    exibe(COLEGIADA, { quorum: [recusa('quorum', 'Antiga.', true)] }, { quorum: 'Da tela.' });

    expect(elemento('quorum-recusas')?.textContent).toContain('será conferida de novo');
    expect(elemento('quorum-erro')?.textContent).toContain('Da tela.');
    expect(elemento('quorum-erro')?.getAttribute('role')).toBe('alert');
    expect(elemento('quorum')?.getAttribute('aria-describedby')).toBe(
      `${ID}-quorum-erro ${ID}-quorum-recusas`,
    );
  });

  it('só descreve o controle com a recusa a conferir, sem marcá-lo como inválido', () => {
    exibe(COLEGIADA, { criterio: [recusa('criterio', 'Antiga.', true)] });

    expect(elemento('criterio')?.getAttribute('aria-invalid')).toBeNull();
    expect(elemento('criterio')?.getAttribute('aria-describedby')).toBe(`${ID}-criterio-recusas`);
  });

  it('junta a dica, o erro da tela e a recusa, nessa ordem, no quórum fixo', () => {
    exibe(
      comRegra({ encerramento: ENCERRAMENTOS.todosOsTitulares.codigo, quorum: '5' }),
      { quorum: [recusa('quorum', 'Antiga.', true)] },
      { quorum: 'Da tela.' },
    );

    expect(elemento('quorum')?.getAttribute('aria-describedby')).toBe(
      `${ID}-quorum-dica ${ID}-quorum-erro ${ID}-quorum-recusas`,
    );
  });

  it('mostra sob o modo a recusa de um controle que a tela não mostra para a regra', () => {
    exibe(comRegra({ integrantes: '1' }), { desempate: [recusa('desempate', 'Sem empate.')] });

    expect(elemento('desempate')).toBeNull();
    expect(elemento('desempate-recusas')).toBeNull();
    expect(elemento('modo-recusas')?.textContent).toContain('Sem empate.');
    expect(elemento('modo')?.getAttribute('aria-invalid')).toBe('true');
    expect(elemento('modo')?.getAttribute('aria-describedby')).toBe(`${ID}-modo-recusas`);
  });

  it('mostra sob o modo a recusa da regra inteira e a dele, e todas se não há regra', () => {
    exibe(null, {
      regra: [recusa('regra', 'Declare a regra.')],
      quorum: [recusa('quorum', 'Quórum.')],
    });

    expect(elemento('modo-recusas')?.textContent).toContain('Declare a regra.');
    expect(elemento('modo-recusas')?.textContent).toContain('Quórum.');
  });

  it('mostra a recusa da faixa enviada pela API sob o modo', () => {
    const recusas = recusasDaFaixaDeIntegrantesDevolvidasParaABanca();
    exibe(COLEGIADA, recusas);
    expect(elemento('modo-recusas')?.textContent).toContain('Confira a faixa.');
  });

  it('mostra o controle com a recusa dele, e não sob o modo, quando a tela o mostra', () => {
    exibe(COLEGIADA, { desempate: [recusa('desempate', 'Sem empate.')] });

    expect(elemento('desempate-recusas')?.textContent).toContain('Sem empate.');
    expect(elemento('modo-recusas')).toBeNull();
  });

  it('mostra sob o modo a recusa do resultado sem unanimidade quando o critério não a pede', () => {
    exibe(COLEGIADA, { semUnanimidade: [recusa('semUnanimidade', 'Sem unanimidade.')] });

    expect(elemento('modo-recusas')?.textContent).toContain('Sem unanimidade.');
  });
});

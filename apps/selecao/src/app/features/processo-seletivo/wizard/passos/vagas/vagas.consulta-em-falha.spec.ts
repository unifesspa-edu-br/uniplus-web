import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import {
  ProcessoSeletivoDto,
  SELECAO_BASE_PATH,
  SituacaoDoProcessoSeletivoCodigo,
} from '@uniplus/shared-data/selecao';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { GravacaoDosCamposPressupostos } from '../../shared/campos-pressupostos.service';
import { CatalogoDeDados } from '../cronograma/catalogos/catalogo-de-dados.service';
import { CatalogosDeDistribuicao } from './catalogos-de-distribuicao.service';
import { CatalogoDasRegrasDoPreenchimento } from '../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { VagasPassoComponent } from './vagas.component';
import {
  AC_MODALIDADE,
  BASE,
  LB_PPI,
  LB_Q,
  MODALIDADES,
  MODALIDADES_DA_OFERTA,
  distribuicaoComModalidades,
  gravadaDe,
} from './vagas.testing';

describe('VagasPassoComponent — consulta com o catálogo em falha', () => {
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let fixture: ComponentFixture<VagasPassoComponent>;
  let tela: HTMLElement;

  /** Toda requisição pendente falha: nenhum catálogo chega. */
  const falharPendentes = () => {
    for (const requisicao of controller.match(() => true)) {
      requisicao.flush(null, { status: 500, statusText: 'Erro interno' });
    }
    fixture.detectChanges();
  };

  const leitura = () => (tela.textContent ?? '').replace(/\s+/g, ' ');

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VagasPassoComponent],
      providers: [
        ProcessoSeletivoStore,
        CadastroInicial,
        ReleituraDoSnapshot,
        GravacaoDoProcesso,
        CatalogoDeDados,
        GravacaoDosCamposPressupostos,
        CatalogosDeDistribuicao,
        CatalogoDasRegrasDoPreenchimento,
        { provide: PUBLICACOES_BASE_PATH, useValue: BASE },
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        { provide: ORGANIZACAO_BASE_PATH, useValue: BASE },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VagasPassoComponent);
    store = TestBed.inject(ProcessoSeletivoStore);
    controller = TestBed.inject(HttpTestingController);
    tela = fixture.nativeElement as HTMLElement;

    store.patchObjectSection('vagas', {
      ofertas: [{ ...distribuicaoComModalidades(), referenciaReservaDemograficaId: 'ref-1' }],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();
    falharPendentes();
  });

  afterEach(() => controller.verify());

  it('lê o gravado, sem botão para tentar de novo nem aviso de carregamento ou de erro', () => {
    expect(store.emConsulta()).toBe(true);
    expect(tela.querySelectorAll('.step-card button')).toHaveLength(0);
    expect(tela.querySelector('.step-card [role="alert"]')).toBeNull();
    expect(leitura()).not.toContain('Carregando');
    expect(leitura()).not.toContain('Tentar novamente');
    expect(leitura()).toContain('DISTRIB-VAGAS-LEI-12711 · versão v1');
    expect(leitura()).toContain('AJUSTE-PADRAO · versão v1');
  });

  it('diz o que o catálogo não deu, sem concluir que a oferta ou a modalidade não existem', () => {
    expect(leitura()).toContain('Os catálogos de ofertas, modalidades e regras não foram lidos');
    expect(leitura()).toContain('Oferta sem nome: catálogo não foi lido');
    expect(leitura()).toContain('LB_PPI — nome: o catálogo não foi lido');
    expect(leitura()).toContain('Referência gravada, mas o catálogo não foi lido');
    expect(leitura()).not.toContain('Oferta fora do catálogo');
    expect(leitura()).not.toContain('Nenhuma modalidade oferecida');
  });

  it('não conta ofertas disponíveis, que dependem do catálogo e só servem a quem edita', () => {
    expect(leitura()).toContain('1 no quadro');
    expect(leitura()).not.toContain('disponíveis');
  });

  it('no regime federal, só a modalidade com quantidade gravada vira coluna, na ordem do padrão', () => {
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicaoComModalidades(),
          quadro: [
            { modalidadeId: AC_MODALIDADE, quantidade: '80' },
            { modalidadeId: LB_PPI, quantidade: '10' },
          ],
        },
      ],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    const nomes = ['LB_PPI', 'LB_Q', 'AC'];
    const cabecalhos = Array.from(tela.querySelectorAll('.vagas-table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(cabecalhos.filter((c) => nomes.includes(c ?? ''))).toEqual(['LB_PPI', 'AC']);
    const celulas = Array.from(tela.querySelectorAll('.vagas-table td[data-label]')).map(
      (td) => `${td.getAttribute('data-label')}=${td.textContent?.trim()}`,
    );
    expect(celulas).toEqual(expect.arrayContaining(['LB_PPI=10', 'AC=80']));
    expect(celulas.filter((c) => c.startsWith('LB_Q='))).toEqual([]);
    expect(celulas).not.toContain('LB_Q=0');
  });

  /** O snapshot traz descrição e composição: a consulta as lê dele, sem esperar pelo catálogo. */
  it('lê descrição e composição do snapshot gravado, mesmo com o catálogo fora do ar', () => {
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicaoComModalidades(),
          modalidades: [
            {
              id: LB_PPI,
              codigo: 'LB_PPI',
              nome: 'Baixa renda PPI',
              gravada: gravadaDe('Baixa renda PPI', 'DENTRO_DA_RESERVA_LEGAL'),
            },
            {
              id: AC_MODALIDADE,
              codigo: 'AC',
              nome: 'Ampla concorrência',
              gravada: gravadaDe('Ampla concorrência', 'RETIRADA_DE_OUTRA_MODALIDADE'),
            },
          ],
          quadro: [{ modalidadeId: AC_MODALIDADE, quantidade: '80' }],
        },
      ],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    expect(leitura()).toContain('LB_PPI — Baixa renda PPI');
    expect(leitura()).toContain('AC — Ampla concorrência');
    expect(leitura()).not.toContain('nome: o catálogo');
    const colunas = Array.from(tela.querySelectorAll('.vagas-table thead th')).map((th) =>
      th.textContent?.trim(),
    );
    expect(colunas).toContain('AC — Ampla concorrência');
    expect(colunas).not.toContain('LB_PPI — Baixa renda PPI');
  });

  /** O catálogo mudou depois da publicação: vale o gravado, e a modalidade que saiu continua. */
  it('com o catálogo divergente do snapshot, mostra o gravado e mantém a modalidade que saiu dele', () => {
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicaoComModalidades(),
          regraDistribuicaoCodigo: 'DISTRIB-VAGAS-INSTITUCIONAL',
          modalidades: [
            {
              id: LB_PPI,
              codigo: 'LB_PPI',
              nome: 'Descrição publicada',
              gravada: gravadaDe('Descrição publicada', 'RETIRADA_DE_OUTRA_MODALIDADE'),
            },
            {
              id: LB_Q,
              codigo: 'LB_Q',
              nome: 'Quilombola publicada',
              gravada: gravadaDe('Quilombola publicada', 'RETIRADA_DE_OUTRA_MODALIDADE'),
            },
          ],
          quadro: [
            { modalidadeId: LB_PPI, quantidade: '10' },
            { modalidadeId: LB_Q, quantidade: '7' },
          ],
        },
      ],
    });
    // Hoje o catálogo só conhece LB_PPI, com outra descrição e outra composição.
    fixture.componentInstance.catalogos.modalidades.set([
      {
        id: LB_PPI,
        codigo: 'LB_PPI',
        nome: 'Nome de hoje',
        composicaoVagas: MODALIDADES[0].composicaoVagas,
      } as never,
    ]);
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    expect(leitura()).toContain('LB_PPI — Descrição publicada');
    expect(leitura()).not.toContain('Nome de hoje');
    expect(leitura()).toContain('LB_Q — Quilombola publicada');
    const celulas = Array.from(tela.querySelectorAll('.vagas-table td[data-label]')).map(
      (td) => `${td.getAttribute('data-label')}=${td.textContent?.trim()}`,
    );
    expect(celulas).toEqual(
      expect.arrayContaining(['LB_PPI — Descrição publicada=10', 'LB_Q — Quilombola publicada=7']),
    );
  });

  it('padrão sem modalidades diz que nenhuma é oferecida, e não que não leu', () => {
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    store.patchObjectSection('vagas', {
      ofertas: [{ ...distribuicaoComModalidades(), modalidades: [], quadro: [] }],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    expect(leitura()).toContain('Nenhuma modalidade oferecida');
    expect(leitura()).not.toContain('nome: o catálogo');
  });

  it('enquanto os catálogos carregam, avisa que carrega e não diz que não leu', () => {
    const catalogos = fixture.componentInstance.catalogos;
    catalogos.erro.set(null);
    catalogos.carregando.set(true);
    fixture.detectChanges();

    expect(tela.querySelector('[role="status"]')?.textContent).toContain('Carregando');
    expect(leitura()).toContain('LB_PPI — nome: o catálogo ainda carrega');
    expect(leitura()).not.toContain('não foi lido');
    expect(tela.querySelector('[role="alert"]')).toBeNull();
  });

  it('nova tentativa que falha depois de uma carga boa mantém o que já foi lido', () => {
    const catalogos = fixture.componentInstance.catalogos;
    catalogos.modalidades.set([{ ...MODALIDADES_DA_OFERTA[0], nome: 'Ampla PPI' } as never]);
    fixture.detectChanges();

    expect(catalogos.erro()).not.toBeNull();
    expect(leitura()).toContain('LB_PPI — Ampla PPI');
    expect(leitura()).not.toContain(
      'Os catálogos de ofertas, modalidades e regras não foram lidos',
    );
  });

  it('diz "Não declarada" para a regra de ajuste que o processo não gravou', () => {
    // O store não aceita mutação em consulta: grava como rascunho e volta a publicado.
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicaoComModalidades(),
          regraAjusteCodigo: null,
          regraAjusteVersao: null,
          referenciaReservaDemograficaId: null,
        },
      ],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    const regraDeAjuste = Array.from(tela.querySelectorAll('.dado')).find((par) =>
      par.textContent?.includes('Regra de ajuste'),
    );
    expect(regraDeAjuste?.textContent).toContain('Não declarada');
    expect(leitura()).not.toContain('Referência gravada');
  });

  it('em edição, a falha dos catálogos continua pedindo nova tentativa', () => {
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.RASCUNHO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();

    expect(store.emConsulta()).toBe(false);
    expect(tela.querySelector('[role="alert"]')?.textContent).toContain(
      'O servidor não está respondendo no momento. Tente de novo em alguns minutos.',
    );
    expect(tela.querySelector('button')?.textContent).toContain('Tentar novamente');
  });
});

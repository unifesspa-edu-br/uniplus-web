import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  configurarPagina,
  montarPagina,
  gravarSemResposta,
  idsRepetidos,
  type Montagem,
} from '../../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../../editor/motivos-da-edicao-do-processo';
import { distribuicao, OFERTA } from '../vagas.testing';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { EscolhaDoPreenchimento } from '../servicos/escolha-do-preenchimento.service';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { PreenchimentoDasVagasDoPassoComponent } from './preenchimento-das-vagas-do-passo.component';

const referencia = { codigo: 'R', versao: '1' };
const regra = {
  ...referencia,
  baseLegal: '',
  ordemDeOcupacao: ['A', 'B'],
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: ['B'] }],
};

type RegraDeTeste = Omit<typeof regra, 'ordemDeOcupacao' | 'quadroDeRemanejamento'> & {
  ordemDeOcupacao: string[] | null;
  quadroDeRemanejamento: typeof regra.quadroDeRemanejamento | null;
};

function criarEscolha() {
  return {
    opcoes: signal<{ ocupacao: RegraDeTeste[]; quadro: RegraDeTeste[]; momento: RegraDeTeste[] }>({
      ocupacao: [regra],
      quadro: [regra],
      momento: [],
    }),
    escolha: signal({
      regraDeOcupacao: referencia,
      regraDoQuadro: referencia,
      regraDoMomento: null,
      ordemDeOcupacao: ['A', 'B'],
    }),
    conjunto: signal(['A', 'B']),
    temOfertaAberta: signal(false),
    bloco: signal<object | null>({}),
    aviso: signal<string | null>(null),
    escolher: vi.fn(),
    mudarOrdem: vi.fn(),
    recusasDe: () => [],
    recusasDaLinha: () => [],
  };
}

function configurar(escolha: ReturnType<typeof criarEscolha>, store: object, estado: object) {
  TestBed.configureTestingModule({
    providers: [
      { provide: MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, useValue: signal('motivo-teste') },
      { provide: ProcessoSeletivoStore, useValue: store },
      { provide: EstadoDoPassoDeVagas, useValue: estado },
      { provide: EscolhaDoPreenchimento, useValue: escolha },
      { provide: CatalogoDasRegrasDoPreenchimento, useValue: { situacao: signal('pronta') } },
      {
        provide: CatalogosDeDistribuicao,
        useValue: { modalidades: signal([{ codigo: 'A', id: '1', nome: 'Ampla' }]) },
      },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
}

function montar() {
  const escolha = criarEscolha();
  const store = {
    emConsulta: signal(false),
    aceitaEdicao: signal(true),
    oferta: { preenchimento: signal(null) },
    campoDasVagasEmFoco: signal(null),
  };
  const estado = { distribuicoes: signal<object[]>([{}]) };
  configurar(escolha, store, estado);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDoPassoComponent);
  return { fixture, escolha, store, estado, tela: fixture.nativeElement as HTMLElement };
}

describe('Motivo da indisponibilidade', () => {
  it.each(['falhou', 'carregando'] as const)('explica e impede a recarga em %s', (situacao) => {
    const p = montar();
    const catalogo = TestBed.inject(CatalogoDasRegrasDoPreenchimento);
    vi.spyOn(catalogo, 'situacao').mockReturnValue(situacao);
    const carregar = vi.fn();
    Object.assign(catalogo, { carregar, recarregar: carregar });
    p.fixture.detectChanges();
    const botao = p.tela.querySelector<HTMLButtonElement>('button');
    if (botao === null) throw new Error('O botão de recarga não está na tela.');
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    botao.click();
    expect(carregar).toHaveBeenCalledOnce();
    carregar.mockClear();
    document.body.append(p.tela);
    botao.focus();
    p.store.aceitaEdicao.set(false);
    p.fixture.detectChanges();
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    const motivo = document.createElement('p');
    motivo.id = 'motivo-teste';
    p.tela.append(motivo);
    expect(botao.getAttribute('aria-describedby')).toBe(motivo.id);
    expect(p.tela.querySelectorAll('#motivo-teste')).toHaveLength(1);
    expect(botao.disabled).toBe(false);
    botao.click();
    p.fixture.detectChanges();
    expect(document.activeElement).toBe(botao);
    expect(carregar).not.toHaveBeenCalled();
    p.tela.remove();
  });
  it('associa o grupo ao motivo e mantém as escolhas desabilitadas', () => {
    const p = montar();
    const opcoes = [regra, { ...regra, codigo: 'S' }];
    p.escolha.opcoes.set({ ocupacao: opcoes, quadro: opcoes, momento: opcoes });
    p.fixture.detectChanges();
    expect(p.tela.querySelector('fieldset.step-card')?.hasAttribute('aria-describedby')).toBe(
      false,
    );
    const motivo = document.createElement('p');
    motivo.id = 'motivo-teste';
    p.tela.append(motivo);
    p.store.aceitaEdicao.set(false);
    p.fixture.detectChanges();
    expect(p.tela.querySelectorAll('#motivo-teste')).toHaveLength(1);
    expect(p.tela.querySelector('fieldset.step-card')?.getAttribute('aria-describedby')).toBe(
      'motivo-teste',
    );
    const radios = p.tela.querySelectorAll<HTMLInputElement>('input[type="radio"]');
    expect(radios).toHaveLength(6);
    expect(Array.from(radios).every((radio) => radio.disabled)).toBe(true);
  });
});

describe('Motivos na página de processo', () => {
  beforeEach(configurarPagina);
  const motivos = [
    {
      id: IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      ativar: async (m: Montagem) => m.store.salvando.set(true),
    },
    { id: IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta, ativar: gravarSemResposta },
    {
      id: IDS_DO_MOTIVO_DA_EDICAO.leituraPendente,
      ativar: async (m: Montagem) => m.store.releituraPendente.set(true),
    },
  ];
  it.each(motivos)('associa o grupo ao aviso $id existente', async ({ id, ativar }) => {
    const m = montarPagina();
    m.store.patchObjectSection('vagas', { ofertas: [distribuicao(OFERTA)] });
    m.store.goTo(3);
    m.fixture.detectChanges();
    await ativar(m);
    m.fixture.detectChanges();
    const pagina = m.fixture.nativeElement as HTMLElement;
    expect(pagina.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
    expect(idsRepetidos(pagina)).toEqual([]);
    const grupo = pagina.querySelector('sel-preenchimento-das-vagas-do-passo fieldset.step-card');
    expect(grupo?.getAttribute('aria-describedby')).toBe(id);
  });
});

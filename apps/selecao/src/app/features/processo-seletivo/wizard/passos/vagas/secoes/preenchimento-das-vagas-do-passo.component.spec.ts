import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { describe, expect, it, vi } from 'vitest';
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
      regraDoMomento: null as typeof referencia | null,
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
    remoteSnapshot: signal<object | null>(null),
    campoDasVagasEmFoco: signal(null),
  };
  const estado = { distribuicoes: signal<object[]>([{}]) };
  configurar(escolha, store, estado);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDoPassoComponent);
  return { fixture, escolha, store, estado, tela: fixture.nativeElement as HTMLElement };
}

describe('Preenchimento das vagas', () => {
  it.each(['falhou', 'carregando'] as const)(
    'desabilita a recarga do catálogo em %s durante a gravação e habilita ao terminar',
    (situacao) => {
      const p = montar();
      const catalogo = TestBed.inject(CatalogoDasRegrasDoPreenchimento);
      vi.spyOn(catalogo, 'situacao').mockReturnValue(situacao);
      p.store.aceitaEdicao.set(false);
      p.fixture.detectChanges();
      const botao = p.tela.querySelector<HTMLButtonElement>('button');
      expect(botao?.textContent).toContain(
        situacao === 'falhou' ? 'Tentar de novo' : 'Carregar de novo',
      );
      expect(botao?.getAttribute('aria-disabled')).toBe('true');
      p.store.aceitaEdicao.set(true);
      p.fixture.detectChanges();
      expect(botao?.getAttribute('aria-disabled')).toBeNull();
    },
  );
  it('desabilita as regras durante a gravação e habilita ao terminar', () => {
    const p = montar();
    const opcoes = [regra, { ...regra, codigo: 'S' }];
    p.escolha.opcoes.set({ ocupacao: opcoes, quadro: opcoes, momento: opcoes });
    p.store.aceitaEdicao.set(false);
    p.fixture.detectChanges();
    const radios = Array.from(p.tela.querySelectorAll<HTMLInputElement>('input[type="radio"]'));
    expect(radios.length).toBe(6);
    expect(radios.every((radio) => radio.disabled)).toBe(true);
    p.store.aceitaEdicao.set(true);
    p.fixture.detectChanges();
    expect(radios.every((radio) => !radio.disabled)).toBe(true);
  });
  it('mostra a ordem e o quadro da regra fechada sem controles editáveis', () => {
    const p = montar();
    p.fixture.detectChanges();
    expect(p.tela.querySelector('table caption')?.textContent).toContain('Quadro de remanejamento');
    expect(p.tela.querySelector('th[scope="row"]')?.textContent).toContain('A');
    expect(p.tela.querySelector('input')).toBeNull();
    expect(p.tela.textContent).toContain('B');
  });

  it('mostra o nome da modalidade na ordem e no quadro', () => {
    const p = montar();
    p.fixture.detectChanges();
    expect(p.tela.querySelector('ol')?.textContent).toContain('A — Ampla');
    expect(p.tela.querySelector('table')?.textContent).toContain('A — Ampla');
  });

  it('mostra a ordem do conjunto aberto e aponta o cadastro de cada modalidade', () => {
    const p = montar();
    const aberta = { ...regra, ordemDeOcupacao: null, quadroDeRemanejamento: null };
    p.escolha.opcoes.set({ ocupacao: [aberta], quadro: [aberta], momento: [] });
    p.escolha.temOfertaAberta.set(true);
    p.escolha.bloco.set(null);
    p.fixture.detectChanges();
    expect(p.tela.querySelector('input[type="number"]')).toBeNull();
    expect(p.tela.textContent).toContain('Definido no cadastro da modalidade');
    expect(p.tela.textContent).toContain(
      'O preenchimento das vagas ainda não pode ser gravado quando as modalidades são escolhidas pelo processo (regra «Distribuição institucional»). Sem ele, a publicação do processo é recusada. Para publicar agora, escolha uma regra de distribuição que já determina as modalidades.',
    );
    expect(p.tela.querySelector('a')?.getAttribute('href')).toContain('/modalidades/1');
    expect(p.tela.textContent).toContain('B');
  });

  it('anuncia o refazimento sem mover o foco', () => {
    const p = montar();
    p.fixture.detectChanges();
    const botao = document.createElement('button');
    document.body.append(botao);
    botao.focus();
    p.escolha.aviso.set('As escolhas foram refeitas.');
    p.fixture.detectChanges();
    expect(p.tela.querySelector('[role="status"]')?.textContent).toContain('refeitas');
    expect(document.activeElement).toBe(botao);
    botao.remove();
  });

  it('em consulta mostra as regras e os dados gravados sem catálogo', () => {
    const p = montar();
    p.store.emConsulta.set(true);
    p.store.remoteSnapshot.set({
      preenchimentoDasVagas: {
        regraDeOcupacao: referencia,
        regraDoQuadroDeRemanejamento: referencia,
        regraDoMomentoDoRemanejamento: null,
        ordemDeOcupacao: ['C'],
        quadroDeRemanejamento: [{ modalidadeCodigo: 'C', destinos: [] }],
      },
    });
    p.escolha.opcoes.set({ ocupacao: [], quadro: [], momento: [] });
    p.fixture.detectChanges();
    expect(p.tela.textContent).toContain('C');
    expect(p.tela.textContent).toContain('Sem destino');
    expect(p.tela.querySelector('input')).toBeNull();
  });

  it('mostra a instrução no grupo e a retira ao escolher', () => {
    const p = montar();
    p.escolha.opcoes.update((opcoes) => ({ ...opcoes, momento: [regra] }));
    p.fixture.detectChanges();
    const grupo = p.tela.querySelector('sel-regra-do-preenchimento:last-of-type');
    expect(grupo?.textContent).toContain('Escolha a regra do momento do remanejamento.');
    p.escolha.escolha.update((atual) => ({ ...atual, regraDoMomento: referencia }));
    p.fixture.detectChanges();
    expect(grupo?.textContent).not.toContain('Escolha a regra do momento do remanejamento.');
  });

  it('não avisa em oferta aberta nem sem distribuição', () => {
    const p = montar();
    p.escolha.opcoes.update((opcoes) => ({ ...opcoes, momento: [regra] }));
    p.escolha.temOfertaAberta.set(true);
    p.fixture.detectChanges();
    expect(p.tela.textContent).not.toContain('Escolha a regra do momento do remanejamento.');
    p.escolha.temOfertaAberta.set(false);
    p.estado.distribuicoes.set([]);
    p.fixture.detectChanges();
    expect(p.tela.textContent).not.toContain('Escolha a regra do momento do remanejamento.');
  });

  it('mostra o momento sem opções no catálogo lido e oculta toda a seção sem ofertas', () => {
    const p = montar();
    p.fixture.detectChanges();
    expect(p.tela.textContent).toContain('O catálogo não tem regra do momento do remanejamento.');
    p.estado.distribuicoes.set([]);
    p.fixture.detectChanges();
    expect(p.tela.querySelector('fieldset')).toBeNull();
  });
});

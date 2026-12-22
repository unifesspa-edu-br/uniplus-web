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

const regra = {
  codigo: 'R',
  versao: '1',
  baseLegal: '',
  ordemDeOcupacao: ['A'],
  quadroDeRemanejamento: [{ modalidadeCodigo: 'A', destinos: [] }],
};
const recusa = (texto: string, referencia: string) => [{ texto, codigo: 'ERRO', referencia }];

function montar() {
  const grupos = signal<Record<string, ReturnType<typeof recusa>>>({});
  const escolha = {
    opcoes: signal({ ocupacao: [regra], quadro: [regra], momento: [regra] }),
    escolha: signal({
      regraDeOcupacao: regra,
      regraDoQuadro: regra,
      regraDoMomento: regra,
      ordemDeOcupacao: ['A'],
    }),
    conjunto: signal(['A']),
    temOfertaAberta: signal(false),
    bloco: signal({}),
    aviso: signal(null),
    recusasDe: (grupo: string) => grupos()[grupo] ?? [],
    recusasDaLinha: (grupo: string, indice: number) => grupos()[`${grupo}-${indice}`] ?? [],
    escolher: vi.fn(() => grupos.set({})),
    mudarOrdem: vi.fn(),
  };
  configurar(escolha);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDoPassoComponent);
  return { fixture, grupos, escolha, tela: fixture.nativeElement as HTMLElement };
}

function configurar(escolha: object) {
  TestBed.configureTestingModule({
    providers: [
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          emConsulta: signal(false),
          aceitaEdicao: signal(true),
          oferta: { preenchimento: signal(null) },
          campoDasVagasEmFoco: signal(null),
        },
      },
      { provide: EstadoDoPassoDeVagas, useValue: { distribuicoes: signal([{}]) } },
      { provide: EscolhaDoPreenchimento, useValue: escolha },
      { provide: CatalogoDasRegrasDoPreenchimento, useValue: { situacao: signal('pronta') } },
      { provide: CatalogosDeDistribuicao, useValue: { modalidades: signal([]) } },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
}

describe('Recusas do preenchimento', () => {
  it('mostra cada grupo no campo correspondente e a recusa geral em alerta', () => {
    const p = montar();
    p.grupos.set({
      ocupacao: recusa('Ocupação recusada', 'regraDeOcupacao'),
      'regra-do-quadro': recusa('Regra recusada', 'regraDoQuadroDeRemanejamento'),
      quadro: recusa('Quadro recusado', 'quadroDeRemanejamento'),
      momento: recusa('Momento recusado', 'regraDoMomentoDoRemanejamento'),
      geral: recusa('Preenchimento recusado', 'preenchimentoDasVagas'),
      'ordem-0': recusa('Ordem recusada', 'ordemDeOcupacao[0]'),
      'quadro-0': recusa('Linha recusada', 'quadroDeRemanejamento[0]'),
    });
    p.fixture.detectChanges();
    const regras = p.tela.querySelectorAll('sel-regra-do-preenchimento');
    expect(regras[0].textContent).toContain('Ocupação recusada');
    expect(regras[1].textContent).toContain('Regra recusada');
    expect(regras[2].textContent).toContain('Momento recusado');
    expect(p.tela.querySelector('[role="alert"]')?.textContent).toContain('Preenchimento recusado');
    expect(p.tela.querySelector('sel-ordem-de-ocupacao li')?.textContent).toContain(
      'Ordem recusada',
    );
    expect(p.tela.querySelector('sel-quadro-de-remanejamento')?.textContent).toContain(
      'Quadro recusado',
    );
    expect(p.tela.querySelector('sel-quadro-de-remanejamento tbody tr')?.textContent).toContain(
      'Linha recusada',
    );
  });
});

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AppConfigService } from '@uniplus/shared-data/config';
import { TipoRegraCodigo, type RegraCatalogoDto } from '@uniplus/shared-data/selecao';
import { mockProblemDetails } from '@uniplus/shared-testing';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ProcessoSeletivoStore } from '../../../processo-seletivo.store';
import { CatalogoDasRegrasDoPreenchimento } from '../../../shared/preenchimento-das-vagas/catalogo-das-regras-do-preenchimento.service';
import { NumeracaoDasRespostasRecusadas } from '../../../shared/recusas/numeracao-das-respostas-recusadas';
import { RecusasDaPublicacao } from '../../../shared/recusas/recusas-da-publicacao.service';
import { passoPeloRotulo } from '../../revisao/destino-das-pendencias';
import { CatalogosDeDistribuicao } from '../catalogos-de-distribuicao.service';
import { distribuicao } from '../distribuicao-de-vagas.testing';
import { EscolhaDoPreenchimento } from '../servicos/escolha-do-preenchimento.service';
import { EstadoDoPassoDeVagas } from '../servicos/estado-do-passo-de-vagas';
import { PreenchimentoDasVagasDoPassoComponent } from './preenchimento-das-vagas-do-passo.component';

const CODIGO_DO_MOMENTO = 'uniplus.selecao.preenchimento_das_vagas.regra_do_momento_obrigatoria';
const CODIGO_NAO_DECLARADO = 'uniplus.selecao.preenchimento_das_vagas.nao_declarado';
const CAMPO_DO_MOMENTO = '/preenchimentoDasVagas/regraDoMomentoDoRemanejamento';
const PASSO_DE_VAGAS = passoPeloRotulo('Vagas').indice;
const momento = {
  codigo: 'MOMENTO',
  versao: '1',
  baseLegal: 'Lei',
  tipo: { codigo: TipoRegraCodigo.REGRA_MOMENTO_REMANEJAMENTO },
} as RegraCatalogoDto;

interface Cenario {
  readonly regras?: readonly RegraCatalogoDto[];
  readonly situacao?: 'carregando' | 'falhou' | 'pronta';
  readonly ofertaAberta?: boolean;
}

function catalogosDeDistribuicao(ofertaAberta: boolean) {
  const oferta = distribuicao();
  const aberta = {
    codigo: oferta.regraDistribuicaoCodigo,
    versao: oferta.regraDistribuicaoVersao,
    modalidadesAdmitidas: null,
  };
  return {
    regrasDistribuicao: signal(ofertaAberta ? [aberta] : []),
    carregando: signal(false),
    modalidades: signal([]),
  };
}

function configurar(cenario: Cenario) {
  const catalogo = {
    regras: signal(cenario.regras ?? [momento]),
    situacao: signal(cenario.situacao ?? 'pronta'),
    carregar: vi.fn(),
  };
  const estado = {
    distribuicoes: signal([distribuicao()]),
    quadroAlterado: signal(false),
  };
  TestBed.configureTestingModule({
    providers: [
      ProcessoSeletivoStore,
      NumeracaoDasRespostasRecusadas,
      RecusasDaPublicacao,
      EscolhaDoPreenchimento,
      { provide: EstadoDoPassoDeVagas, useValue: estado },
      { provide: CatalogoDasRegrasDoPreenchimento, useValue: catalogo },
      {
        provide: CatalogosDeDistribuicao,
        useValue: catalogosDeDistribuicao(cenario.ofertaAberta ?? false),
      },
      { provide: AppConfigService, useValue: { config: () => ({}) } },
    ],
  });
  return catalogo;
}

function montar(cenario: Cenario = {}) {
  const catalogo = configurar(cenario);
  const store = TestBed.inject(ProcessoSeletivoStore);
  const fixture = TestBed.createComponent(PreenchimentoDasVagasDoPassoComponent);
  const tela = fixture.nativeElement as HTMLElement;
  document.body.appendChild(tela);
  fixture.detectChanges();
  const recusas = TestBed.inject(RecusasDaPublicacao);
  return { fixture, store, catalogo, recusas, tela };
}

type Montagem = ReturnType<typeof montar>;

async function assentar({ fixture }: Montagem): Promise<void> {
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 30));
  fixture.detectChanges();
}

async function pedir(c: Montagem, campo: 'momento' | 'preenchimento'): Promise<void> {
  c.store.goTo(PASSO_DE_VAGAS);
  c.store.campoDasVagasEmFoco.set(campo);
  await assentar(c);
}

function recusar(c: Montagem, codigo: string, field: string): void {
  const problema = mockProblemDetails({
    type: `https://exemplo.test/erros/${codigo}`,
    status: 422,
    code: codigo,
    errors: [{ field, code: codigo, message: 'Recusa da publicação.' }],
  });
  c.recusas.registrar(problema, 'Publicação recusada');
  c.fixture.detectChanges();
}

function porId(id: string): HTMLElement {
  const elemento = document.getElementById(id);
  if (elemento === null) throw new Error(`Elemento ${id} ausente`);
  return elemento;
}

function descricaoDe(elemento: HTMLElement): string {
  return (elemento.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent ?? '')
    .join(' ');
}

describe('Ida ao campo do preenchimento das vagas', () => {
  afterEach(() => document.body.replaceChildren());

  it('leva o foco à primeira opção do momento e consome o pedido', async () => {
    const c = montar();
    await pedir(c, 'momento');
    expect(document.activeElement).toBe(porId('preenchimento-momento-opcao-0'));
    expect(c.store.campoDasVagasEmFoco()).toBeNull();
  });

  it('sem regra do momento no catálogo, leva o foco ao grupo que diz isso', async () => {
    const c = montar({ regras: [] });
    await pedir(c, 'momento');
    expect(document.activeElement).toBe(porId('preenchimento-momento-grupo'));
    expect(document.activeElement?.textContent).toContain(
      'O catálogo não tem regra do momento do remanejamento. Ela precisa ser cadastrada antes da publicação.',
    );
  });

  it('com o catálogo que falhou, leva o foco à seção', async () => {
    const c = montar({ regras: [], situacao: 'falhou' });
    recusar(c, CODIGO_DO_MOMENTO, '/preenchimentoDasVagas/regraDoMomentoDoRemanejamento');
    await pedir(c, 'momento');
    expect(document.activeElement).toBe(porId('preenchimento-das-vagas'));
    expect(descricaoDe(porId('preenchimento-das-vagas'))).toContain('Recusa da publicação.');
  });

  it.each(['momento', 'preenchimento'] as const)(
    'com modalidades escolhidas pelo processo, leva o foco ao aviso: %s',
    async (campo) => {
      const c = montar({ ofertaAberta: true });
      await pedir(c, campo);
      expect(document.activeElement).toBe(porId('preenchimento-limitacao'));
    },
  );

  it('leva o foco à seção quando a recusa é do preenchimento', async () => {
    const c = montar();
    await pedir(c, 'preenchimento');
    expect(document.activeElement).toBe(porId('preenchimento-das-vagas'));
  });

  it('espera o catálogo carregar antes de mover o foco', async () => {
    const c = montar({ regras: [], situacao: 'carregando' });
    const focado = document.activeElement;
    await pedir(c, 'momento');
    expect(c.store.campoDasVagasEmFoco()).toBe('momento');
    expect(document.activeElement).toBe(focado);
    c.catalogo.regras.set([momento]);
    c.catalogo.situacao.set('pronta');
    await assentar(c);
    expect(document.activeElement).toBe(porId('preenchimento-momento-opcao-0'));
  });

  it('descarta o pedido quando o passo aberto não é o de Vagas', async () => {
    const c = montar();
    const focado = document.activeElement;
    c.store.campoDasVagasEmFoco.set('momento');
    await assentar(c);
    expect(c.store.campoDasVagasEmFoco()).toBeNull();
    expect(document.activeElement).toBe(focado);
  });
});

describe('Recusas da publicação no preenchimento das vagas', () => {
  afterEach(() => document.body.replaceChildren());

  it('sem regra do momento no catálogo, a recusa continua visível no grupo', () => {
    const c = montar({ regras: [] });
    recusar(c, CODIGO_DO_MOMENTO, CAMPO_DO_MOMENTO);
    expect(descricaoDe(porId('preenchimento-momento-grupo'))).toContain('Recusa da publicação.');
  });

  it('a recusa do momento descreve o grupo até a pessoa escolher a regra', () => {
    const c = montar();
    recusar(c, CODIGO_DO_MOMENTO, CAMPO_DO_MOMENTO);
    const grupo = porId('preenchimento-momento-grupo');
    expect(descricaoDe(grupo)).toContain('Recusa da publicação.');
    expect(grupo.querySelector('a')?.getAttribute('href')).toBe(
      `https://exemplo.test/erros/${CODIGO_DO_MOMENTO}`,
    );
    c.store.patchObjectSection('tipoProcesso', { rotulo: 'Outro' });
    c.fixture.detectChanges();
    expect(c.tela.textContent).toContain('Recusa da publicação.');
    porId('preenchimento-momento-opcao-0').click();
    c.fixture.detectChanges();
    expect(c.tela.textContent).not.toContain('Recusa da publicação.');
  });

  it('a recusa do bloco aparece no topo, descreve a seção e sai quando o rascunho muda', () => {
    const c = montar({ ofertaAberta: true });
    recusar(c, CODIGO_NAO_DECLARADO, '/preenchimentoDasVagas');
    const secao = porId('preenchimento-das-vagas');
    const recusa = porId('preenchimento-recusa');
    expect(recusa.textContent).toContain('Recusa da publicação.');
    expect(recusa.textContent).toContain('nao_declarado');
    expect(recusa.querySelector('a')?.getAttribute('href')).toBe(
      `https://exemplo.test/erros/${CODIGO_NAO_DECLARADO}`,
    );
    expect(descricaoDe(secao)).toContain('Recusa da publicação.');
    expect(descricaoDe(porId('preenchimento-limitacao'))).toContain('Recusa da publicação.');
    c.store.patchObjectSection('tipoProcesso', { rotulo: 'Outro' });
    c.fixture.detectChanges();
    expect(c.tela.textContent).not.toContain('Recusa da publicação.');
    expect(porId('preenchimento-limitacao').getAttribute('aria-describedby')).toBeNull();
  });
});

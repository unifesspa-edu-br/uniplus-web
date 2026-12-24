import { TrilhaContextual } from '../../../trilha-contextual';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  MotivoDaEscolhaDaEdicaoCodigo,
  SELECAO_BASE_PATH,
  SituacaoDaEdicaoComparadaCodigo,
  type EdicaoDaPessoaNoCalculoDto,
  type DetalheDaPessoaDoCalculoDto,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { pessoa } from '../pessoas-do-curso/pessoas-do-calculo.testing';
import { PessoaNoCalculoPage } from './pessoa-no-calculo.page';
import { responderNomeDoProcesso } from '../classificacao.testing';
import { criarUsuarioStub } from '../../inscricoes/inscricoes-do-processo.testing';

const BASE = 'http://localhost:5000';
const URL_DA_PESSOA =
  `${BASE}/api/selecao/processos-seletivos/processo/produtos-previstos/produto` +
  '/calculos-da-classificacao/calculo/cursos/curso/pessoas/inscricao';

const REDACAO = { codigo: 'REDACAO', rotulo: 'Redação' };

function edicao(extra: Partial<EdicaoDaPessoaNoCalculoDto>): EdicaoDaPessoaNoCalculoDto {
  return {
    edicao: '2026',
    situacao: { codigo: SituacaoDaEdicaoComparadaCodigo.VALIDA, rotulo: 'Válida' },
    valor: 740,
    valorSemAcrescimo: 740,
    notasDasAreas: [{ area: REDACAO, nota: 740, presente: true }],
    usada: true,
    motivoDaEscolha: { codigo: MotivoDaEscolhaDaEdicaoCodigo.MAIOR_NOTA, rotulo: 'Maior nota' },
    areaDoDesempate: null,
    zeroPorAusencia: false,
    causas: [],
    ...extra,
  };
}

const ELIMINADA = edicao({
  edicao: '2024',
  usada: false,
  motivoDaEscolha: null,
  causas: [{ codigo: 'CORTE', rotulo: 'Corte', descricao: 'Nota abaixo de 400 em Redação' }],
});

describe('PessoaNoCalculoPage', () => {
  let fixture: ComponentFixture<PessoaNoCalculoPage>;
  let controller: HttpTestingController;
  let usuario: ReturnType<typeof criarUsuarioStub>;

  beforeEach(() => {
    usuario = criarUsuarioStub();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: UserContextService, useValue: usuario },
      ],
    });
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  const texto = () =>
    (fixture.nativeElement as HTMLElement).textContent?.replace(/\s+/g, ' ') ?? '';

  async function propagar(): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }

  async function abrir(): Promise<void> {
    fixture = TestBed.createComponent(PessoaNoCalculoPage);
    const entradas = {
      id: 'processo',
      produtoId: 'produto',
      calculoId: 'calculo',
      ofertaId: 'curso',
      inscricaoId: 'inscricao',
    };
    for (const [nome, valor] of Object.entries(entradas)) {
      fixture.componentRef.setInput(nome, valor);
    }
    await propagar();
    responderNomeDoProcesso(controller);
    await propagar();
  }

  async function responder(corpo: object, status = 200): Promise<void> {
    controller
      .expectOne((r) => r.url === URL_DA_PESSOA)
      .flush(corpo, { status, statusText: `${status}` });
    await propagar();
  }

  const comEdicoes = (extra: Partial<DetalheDaPessoaDoCalculoDto> = {}) => ({
    ...pessoa(),
    edicoes: [edicao({}), ELIMINADA],
    ...extra,
  });

  it('ao entrar outra conta, tira a pessoa da tela e consulta de novo', async () => {
    await abrir();
    await responder(comEdicoes());

    usuario.user.set({ id: 'pessoa-b' });
    await propagar();

    expect(texto()).not.toContain('ENEM 2026');
    await responder(comEdicoes());
    expect(texto()).toContain('ENEM 2026');
  });

  it('mostra cada edição, qual foi usada e por que a outra não contou', async () => {
    await abrir();
    await responder(comEdicoes());

    expect(texto()).toContain('Inscrição 2027-000005 — Marta');
    expect(texto()).toContain('ENEM 2026 — edição usada');
    expect(texto()).toContain('Motivo da escolha Maior nota');
    expect(texto()).toContain('ENEM 2024: Nota abaixo de 400 em Redação');
  });

  it('mostra a ausência na prova ao lado da nota que a API manda', async () => {
    await abrir();
    const faltou = edicao({ notasDasAreas: [{ area: REDACAO, nota: 0, presente: false }] });
    await responder(comEdicoes({ edicoes: [faltou] }));

    const celulas = [...(fixture.nativeElement as HTMLElement).querySelectorAll('tbody td')];
    expect(celulas.map((celula) => celula.textContent?.trim())).toEqual(['0', 'Ausente']);
  });

  it('não mostra modalidade nem vaga a quem a consulta não as entrega', async () => {
    await abrir();
    const restritos = {
      modalidades: undefined,
      vaga: undefined,
      colocacoesNaListaDeEspera: undefined,
      desempate: undefined,
    };
    await responder(comEdicoes(restritos));
    expect(texto()).not.toContain('Modalidades em que concorre');
    expect(texto()).toContain('visíveis só com permissão para dados sensíveis');
    expect(texto()).not.toContain('Vaga ocupada ');
  });

  it('diz que não encontrou a inscrição, sem dizer que ela não tem edição', async () => {
    await abrir();
    await responder({ title: 'Não encontrada', status: 404 }, 404);

    expect(texto()).toContain('Detalhe indisponível para esta inscrição');
    expect(texto()).not.toContain('não registrou edição');
  });
  it('volta à lista com os filtros dela, pelo botão e pela trilha', async () => {
    await TestBed.inject(Router).navigateByUrl('/?modalidade=LB_PPI');
    await abrir();
    await responder(comEdicoes());

    const links = (fixture.nativeElement as HTMLElement).querySelectorAll('a');
    const voltar = Array.from(links).find((a) => a.textContent?.includes('Voltar às pessoas'));
    expect(voltar?.getAttribute('href')).toContain('?modalidade=LB_PPI');
    const nivel = TestBed.inject(TrilhaContextual)
      .itens()
      ?.find(({ label }) => label === 'Pessoas do curso');
    expect(nivel?.queryParams).toEqual({ modalidade: 'LB_PPI' });
  });
});

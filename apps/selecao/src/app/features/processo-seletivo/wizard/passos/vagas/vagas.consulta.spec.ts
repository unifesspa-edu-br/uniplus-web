import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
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
  BASE,
  LISTA_DE_CURSOS,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  OUTRA_OFERTA,
  distribuicao,
} from './vagas.testing';

describe('VagasPassoComponent — consulta', () => {
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let tela: HTMLElement;
  let fixture: ComponentFixture<VagasPassoComponent>;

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

    fixture.detectChanges();
    for (const requisicao of controller.match(() => true)) {
      const url = requisicao.request.url;
      if (url.includes('ofertas-curso')) requisicao.flush(OFERTAS);
      else if (url.includes('cursos')) requisicao.flush(LISTA_DE_CURSOS);
      else if (url.includes('modalidades')) requisicao.flush(MODALIDADES);
      else requisicao.flush([]);
    }
    fixture.detectChanges();

    store.patchObjectSection('vagas', {
      ofertas: [distribuicao(OFERTA), distribuicao(OUTRA_OFERTA)],
    });
    store.remoteSnapshot.set({
      situacao: {
        codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
      },
    } as unknown as ProcessoSeletivoDto);
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  const leitura = () => (tela.textContent ?? '').replace(/\s+/g, ' ');

  it('lê o padrão e as modalidades como texto, sem campo nem ação de edição', () => {
    expect(
      tela.querySelectorAll('.step-card select, .step-card input, .step-card textarea'),
    ).toHaveLength(0);
    expect(tela.querySelectorAll('.step-card button')).toHaveLength(0);
    expect(leitura()).toContain('DISTRIB-VAGAS-INSTITUCIONAL · versão');
    expect(leitura()).toContain('AC_I — Indígena');
    expect(leitura()).not.toContain('Adicionar ofertas ao quadro');
    expect(leitura()).not.toContain('Simular o quadro');
  });

  it('lê o total de cada oferta na tabela do quadro, sem a coluna de ações', () => {
    const tabela = tela.querySelector('table.vagas-table') as HTMLTableElement;

    expect(tabela.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(tabela.querySelector('input')).toBeNull();
    expect(
      Array.from(tabela.querySelectorAll('thead th')).map((th) => th.textContent?.trim()),
    ).not.toContain('Ações');
  });

  it('informa as configurações próprias sem apresentar um padrão ou ações', () => {
    store.projetarSecao('opcoesDeCurso', { numero: '2', indicaCursoDaListaDeEspera: true });
    store.oferta.regrasDasModalidades.set([
      { codigo: 'LB_PPI', nome: 'Baixa renda PPI', descricao: null, regra: [] },
    ]);
    store.projetarSecao('vagas', {
      ofertas: [
        {
          ...distribuicao(OFERTA),
          propria: true,
          modalidades: [{ id: 'cota', codigo: 'LB_PPI', nome: 'Baixa renda PPI' }],
        },
        { ...distribuicao(OUTRA_OFERTA), propria: true },
      ],
    });
    fixture.detectChanges();
    controller.expectOne(`${BASE}/api/configuracao/dados-candidato`).flush([]);
    fixture.detectChanges();

    expect(leitura()).toContain(
      'Este processo foi gravado com ofertas diferentes, cada uma com a sua configuração.',
    );
    expect(tela.querySelector('sel-opcoes-de-curso')?.textContent).toContain(
      'Número de opções de curso',
    );
    expect(tela.querySelector('sel-opcoes-de-curso')?.textContent).toContain('2');
    expect(tela.querySelector('sel-opcoes-de-curso')?.textContent).toContain(
      'Pede o curso da lista de espera',
    );
    expect(tela.querySelector('sel-opcoes-de-curso')?.textContent).toContain('Sim');
    expect(leitura()).toContain('Este processo aplica concorrência dupla');
    expect(tela.querySelector('sel-regras-das-modalidades')?.textContent).toContain('LB_PPI');
    expect(leitura()).not.toContain('Modalidades oferecidas');
    expect(tela.querySelector('sel-regra-da-distribuicao')).toBeNull();
    expect(leitura()).not.toContain('Escolha o padrão');
    expect(leitura()).not.toContain('Voltar ao padrão');
    expect(leitura()).not.toContain('Padrão desta distribuição');
    expect(tela.querySelectorAll('.step-card button')).toHaveLength(0);
    expect(tela.querySelectorAll('table.vagas-table tbody tr')).toHaveLength(2);
  });
});

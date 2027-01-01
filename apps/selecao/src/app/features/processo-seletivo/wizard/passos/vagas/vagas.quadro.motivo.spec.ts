import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import {
  configurarPagina,
  montarPagina,
  idsRepetidos,
} from '../../../processo-seletivo.page.testing';
import { IDS_DO_MOTIVO_DA_EDICAO } from '../../../editor/motivos-da-edicao-do-processo';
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
  REGRA_INSTITUCIONAL,
  REGRA_PSIQ,
  ServicosDasVagas,
  distribuicao,
  servicosDe,
} from './vagas.testing';

let servicos: ServicosDasVagas;

describe('Motivo no quadro de vagas', () => {
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let detectar: () => void;
  let tela: HTMLElement;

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

    TestBed.overrideProvider(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO, {
      useValue: signal('motivo-da-pagina'),
    });
    const fixture = TestBed.createComponent(VagasPassoComponent);
    servicos = servicosDe(fixture);
    store = TestBed.inject(ProcessoSeletivoStore);
    controller = TestBed.inject(HttpTestingController);
    detectar = () => fixture.detectChanges();
    tela = fixture.nativeElement;
    document.body.append(tela);

    detectar();
    for (const requisicao of controller.match(() => true)) {
      const url = requisicao.request.url;
      if (url.includes('ofertas-curso')) requisicao.flush(OFERTAS);
      else if (url.includes('cursos')) requisicao.flush(LISTA_DE_CURSOS);
      else if (url.includes('modalidades')) requisicao.flush(MODALIDADES);
      else if (url.includes('regras-catalogo')) {
        const tipo = requisicao.request.params.get('tipo');
        requisicao.flush(
          tipo === 'REGRA_DISTRIBUICAO_VAGAS' ? [REGRA_INSTITUCIONAL, REGRA_PSIQ] : [],
        );
      } else requisicao.flush([]);
    }
    detectar();
  });

  afterEach(() => {
    tela.remove();
    controller.verify();
  });

  it('libera a tabela e os botões sem impedimento', () => {
    store.patchObjectSection('vagas', { ofertas: [distribuicao(OFERTA)] });
    store.salvando.set(true);
    detectar();
    expect(tela.querySelector('.vagas-table')?.getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina',
    );
    for (const botao of tela.querySelectorAll<HTMLButtonElement>('.vagas-table button')) {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    }
    store.salvando.set(false);
    detectar();
    expect(tela.querySelector('.vagas-table')?.getAttribute('aria-describedby')).toBeNull();
    for (const botao of tela.querySelectorAll<HTMLButtonElement>('.vagas-table button')) {
      expect(botao.disabled).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBeNull();
      expect(botao.getAttribute('aria-describedby')).toBeNull();
    }
    const tornar = vi.spyOn(servicos.estado, 'tornarPropria');
    tela.querySelector<HTMLButtonElement>('.vagas-table button')?.click();
    expect(tornar).toHaveBeenCalledOnce();
  });
  it('descreve a tabela e mantém os campos desabilitados', async () => {
    store.patchObjectSection('vagas', { ofertas: [distribuicao(OFERTA)] });
    store.salvando.set(true);
    detectar();
    expect(tela.querySelector('.vagas-table')?.getAttribute('aria-describedby')).toBe(
      'motivo-da-pagina',
    );
    await Promise.resolve();
    const campos = tela.querySelectorAll<HTMLInputElement>('.vagas-table input');
    expect(campos).toHaveLength(2);
    for (const campo of campos) expect(campo.disabled).toBe(true);
  });
  it('preserva identificadores únicos com várias ofertas', () => {
    store.patchObjectSection('vagas', {
      ofertas: [distribuicao(OFERTA), distribuicao(OUTRA_OFERTA)],
    });
    store.salvando.set(true);
    detectar();
    const ids = Array.from(tela.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
    const botoes = tela.querySelectorAll('.vagas-table button');
    expect(botoes).toHaveLength(4);
    for (const botao of botoes)
      expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
  });

  it.each([
    ['Configurar à parte', 0],
    ['Remover', 1],
  ])('descreve %s, mantém foco e recusa a ação', (_nome, indice) => {
    store.patchObjectSection('vagas', { ofertas: [distribuicao(OFERTA)] });
    detectar();
    const botao = tela.querySelectorAll<HTMLButtonElement>('.vagas-table button')[indice];
    botao.focus();
    store.salvando.set(true);
    detectar();
    const tornar = vi.spyOn(servicos.estado, 'tornarPropria');
    const remover = vi.spyOn(servicos.estado.remocaoPendente, 'set');
    expect(botao.disabled).toBe(false);
    expect(botao.tabIndex).toBe(0);
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    botao.click();
    detectar();
    expect(document.activeElement).toBe(botao);
    expect(tornar).not.toHaveBeenCalled();
    expect(remover).not.toHaveBeenCalled();
  });
});

describe('Motivo real na página', () => {
  beforeEach(configurarPagina);
  it('liga a tabela e os botões ao aviso único com duas ofertas', () => {
    const montagem = montarPagina();
    montagem.store.patchObjectSection('vagas', {
      ofertas: [distribuicao(OFERTA), distribuicao(OUTRA_OFERTA)],
    });
    montagem.store.goTo(3);
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    const pagina = montagem.fixture.nativeElement as HTMLElement;
    const id = IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento;
    expect(pagina.querySelectorAll('[id="' + id + '"]')).toHaveLength(1);
    expect(pagina.querySelector('.vagas-table')?.getAttribute('aria-describedby')).toBe(id);
    const botoes = pagina.querySelectorAll('.vagas-table button');
    expect(botoes).toHaveLength(4);
    for (const botao of botoes) expect(botao.getAttribute('aria-describedby')).toBe(id);
    expect(idsRepetidos(pagina)).toEqual([]);
  });
});

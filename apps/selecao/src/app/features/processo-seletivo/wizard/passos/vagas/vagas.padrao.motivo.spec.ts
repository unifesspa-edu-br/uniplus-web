import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from '../../shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import { ORGANIZACAO_BASE_PATH } from '@uniplus/shared-data/organizacao';
import { PUBLICACOES_BASE_PATH } from '@uniplus/shared-data/publicacoes';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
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
  MODALIDADE,
  MODALIDADES,
  OFERTA,
  OFERTAS,
  REGRA_INSTITUCIONAL,
  REGRA_PSIQ,
  ServicosDasVagas,
  distribuicao,
  servicosDe,
} from './vagas.testing';

let servicos: ServicosDasVagas;

describe('VagasPassoComponent — regra determina o rol de modalidades', () => {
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
    const motivo = document.createElement('p');
    motivo.id = 'motivo-da-pagina';
    tela.append(motivo);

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

  it('nomeia o grupo do padrão durante gravação', () => {
    store.salvando.set(true);
    detectar();
    const grupo = tela.querySelector('[role="group"][aria-label="Padrão do edital para as vagas"]');
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    expect(tela.querySelector('#motivo-da-pagina')).not.toBeNull();
    expect(grupo?.querySelector<HTMLInputElement>('input')?.disabled).toBe(true);
  });
  it('nomeia o grupo das modalidades', () => {
    const grupo = tela.querySelector('.checkbox-grid');
    expect(grupo?.getAttribute('role')).toBe('group');
    expect(grupo?.getAttribute('aria-labelledby')).toBe('f-modalidades-titulo');
  });
  it('não descreve o padrão quando a edição está livre', () => {
    const grupo = tela.querySelector('[aria-label="Padrão do edital para as vagas"]');
    expect(grupo).not.toBeNull();
    expect(grupo?.getAttribute('aria-describedby')).toBeNull();
  });
  function verificarGrade(): void {
    const grade = tela.querySelector('.checkbox-grid');
    const ids = grade?.getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(ids).toContain('motivo-da-pagina');
    expect(ids.length).toBe(2);
    expect(tela.querySelector(`#${ids[1]}`)?.textContent).toContain('A regra escolhida determina');
    expect(grade?.querySelector<HTMLInputElement>('input')?.disabled).toBe(true);
  }
  it('descreve o rol fechado e bloqueia a recomposição durante gravação', () => {
    store.patchObjectSection('vagas', {
      ofertas: [
        {
          ...distribuicao(OFERTA),
          regraDistribuicaoCodigo: 'DISTRIB-VAGAS-PSIQ',
          regraDistribuicaoVersao: 'v1',
          modalidades: [{ id: MODALIDADE, codigo: 'AC_I', nome: '' }],
        },
      ],
    });
    detectar();
    const botao = Array.from(tela.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Recompor pelo rol'),
    );
    expect(botao).toBeDefined();
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    expect(botao?.getAttribute('aria-describedby')).toBeNull();
    botao?.focus();
    expect(document.activeElement).toBe(botao);
    const alterar = vi.spyOn(servicos.estado, 'alterarPadrao');
    store.salvando.set(true);
    detectar();
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.getAttribute('aria-describedby')).toBe('motivo-da-pagina');
    expect(botao?.disabled).toBe(false);
    botao?.click();
    detectar();
    expect(document.activeElement).toBe(botao);
    expect(alterar).not.toHaveBeenCalled();
    verificarGrade();
    const ids = Array.from(tela.querySelectorAll('[id]'), (e) => e.id);
    expect(ids).toContain('f-modalidades-regra-hint');
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('mantém o foco e recusa segunda simulação enquanto há uma em andamento', () => {
    store.patchObjectSection('vagas', { ofertas: [distribuicao(OFERTA)] });
    detectar();
    const botao = Array.from(tela.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Simular o quadro'),
    );
    expect(botao).toBeDefined();
    expect(botao?.getAttribute('aria-disabled')).toBeNull();
    const simular = vi.spyOn(servicos.simulacao, 'simular').mockImplementation(() => {
      servicos.estado.simulacaoEmVoo.set(new Subscription());
    });
    botao?.focus();
    botao?.click();
    detectar();
    expect(botao?.getAttribute('aria-disabled')).toBe('true');
    expect(botao?.disabled).toBe(false);
    botao?.click();
    detectar();
    expect(document.activeElement).toBe(botao);
    expect(simular).toHaveBeenCalledTimes(1);
  });
});

import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { CONFIGURACAO_BASE_PATH } from '@uniplus/shared-data/configuracao';
import {
  CaraterEtapaCodigo,
  OrigemCandidatosCodigo,
  SELECAO_BASE_PATH,
} from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EtapaPontuada } from '../../processo-seletivo.models';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { GravacaoDoProcesso } from '../../shared/gravacao/gravacao-do-processo';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { LeituraDoCadastroDePesos } from '../classificacao/leitura-do-cadastro-de-pesos.service';
import { CatalogosDeClassificacao } from '../classificacao/catalogos-de-classificacao.service';
import { GravacaoDasEdicoes } from '../classificacao/gravacao-das-edicoes.service';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';
import { GravacaoDaClassificacao } from '../classificacao/gravacao-da-classificacao.service';
import { FormulaPassoComponent } from './formula.component';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';

const BASE = 'http://localhost:5000';

function etapaQueCompoeNota(): EtapaPontuada {
  return {
    id: 'etapa-1',
    chave: 'etapa_1',
    nome: 'Prova objetiva',
    carater: CaraterEtapaCodigo.CLASSIFICATORIA,
    tipoEtapaOrigemId: 'tipo-1',
    peso: '1',
    notaMinima: '',
    ordem: 1,
    faseCodigo: '',
    produtos: [],
    inicio: '',
    fim: '',
    bancas: [],
    recursos: [],
    tiposDeDecisao: [],
  };
}

describe('FormulaPassoComponent', () => {
  let fixture: ComponentFixture<FormulaPassoComponent>;
  let componente: FormulaPassoComponent;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FormulaPassoComponent],
      providers: [
        { provide: PermissoesService, useValue: { tem: () => false } },
        ProcessoSeletivoStore,
        CatalogosDeClassificacao,
        GravacaoDaClassificacao,
        GravacaoDasEdicoes,
        { provide: MOSTRAR_RECUSA_DO_PASSO, useValue: () => undefined },
        CadastroInicial,
        GravacaoDoProcesso,
        LeituraDoCadastroDePesos,
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: BASE },
        { provide: CONFIGURACAO_BASE_PATH, useValue: BASE },
        // O passo relê o processo só pelo botão do aviso de quadro velho; esta suíte não o aciona.
        {
          provide: ReleituraDoSnapshot,
          useValue: { reler: async () => 'lida' as const, mensagemDaFalha: signal(null) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FormulaPassoComponent);
    componente = fixture.componentInstance;
    store = TestBed.inject(ProcessoSeletivoStore);
    controller = TestBed.inject(HttpTestingController);

    fixture.detectChanges();
    for (const requisicao of controller.match(() => true)) requisicao.flush([]);
    fixture.detectChanges();
  });

  afterEach(() => controller.verify());

  it('recusa sem a regra de cálculo escolhida', () => {
    expect(componente.validar().valid).toBe(false);
  });

  it('sob classificação importada, não exige arredondamento nem casas', () => {
    componente.escolherRegraCalculo('CLASSIFICACAO_IMPORTADA|1.0');
    store.patchObjectSection('classificacao', {
      regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
      regraOrdemAlocacaoVersao: 'v1',
    });

    expect(componente.validar().valid).toBe(true);
  });

  it('sob fórmula local, exige regra de arredondamento e casas maior que zero', () => {
    componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
    store.patchObjectSection('classificacao', {
      regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
      regraOrdemAlocacaoVersao: 'v1',
    });

    expect(componente.validar().valid).toBe(false);

    componente.escolherRegraArredondamento('PRECISAO_TRUNCAR|v1');
    componente.alterarCasasArredondamento('2');

    expect(componente.validar().valid).toBe(true);
  });

  /**
   * Trocar de ramo de cálculo não apaga o que o operador já digitou do outro
   * lado — só a saída explícita do formulário local zera a exibição do
   * `<select>` de arredondamento, para não sugerir uma escolha que o ramo
   * atual não usa.
   */
  it('some com a escolha de arredondamento ao trocar para classificação importada', () => {
    componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
    componente.escolherRegraArredondamento('PRECISAO_TRUNCAR|v1');
    expect(store.draft().classificacao.regraArredondamentoCodigo).toBe('PRECISAO_TRUNCAR');

    componente.escolherRegraCalculo('CLASSIFICACAO_IMPORTADA|1.0');

    expect(store.draft().classificacao.regraArredondamentoCodigo).toBe('');
  });

  describe('aviso de divisor da média inválido', () => {
    it('não avisa sob classificação importada', () => {
      componente.escolherRegraCalculo('CLASSIFICACAO_IMPORTADA|1.0');
      expect(componente.avisoDeDivisorInvalido()).toBe(false);
    });

    it('avisa sob fórmula local sem etapa que componha a nota', () => {
      componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
      expect(componente.avisoDeDivisorInvalido()).toBe(true);
    });

    it('para de avisar quando o Cronograma declara uma etapa que compõe a nota', () => {
      componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
      store.patchObjectSection('cronograma', { etapas: [etapaQueCompoeNota()] });

      expect(componente.avisoDeDivisorInvalido()).toBe(false);
    });
  });
  describe('escala da nota final', () => {
    const campo = (): HTMLInputElement =>
      (fixture.nativeElement as HTMLElement).querySelector(
        '#f-escala-nota-final',
      ) as HTMLInputElement;
    const erro = (): string | undefined =>
      (fixture.nativeElement as HTMLElement)
        .querySelector('#f-escala-nota-final-erro')
        ?.textContent?.trim();
    const tela = (): HTMLElement => fixture.nativeElement as HTMLElement;

    function passoValidoComEscala(escala: string): void {
      componente.escolherRegraCalculo('FORMULA_MEDIA_PONDERADA|1.0');
      componente.escolherRegraArredondamento('PRECISAO_TRUNCAR|v1');
      componente.alterarCasasArredondamento('2');
      store.patchObjectSection('classificacao', {
        regraOrdemAlocacaoCodigo: 'ALOCACAO_PRIMEIRA_OPCAO_PRIORITARIA',
        regraOrdemAlocacaoVersao: 'v1',
      });
      componente.alterarEscalaNotaFinal(escala);
      fixture.detectChanges();
    }

    it('o campo tem rótulo e dica associados, e o rascunho sem a escala segue válido', () => {
      passoValidoComEscala('');

      expect(
        (fixture.nativeElement as HTMLElement).querySelector('label[for="f-escala-nota-final"]')
          ?.textContent,
      ).toContain('Escala da nota final');
      expect(campo().getAttribute('aria-describedby')).toBe('f-escala-nota-final-dica');
      expect(componente.validar().valid).toBe(true);
    });

    it('sob classificação importada, o campo não aparece e a recusa guardada some', () => {
      passoValidoComEscala('100');
      store.classificacao.recusaDaEscalaDaNotaFinal.set('Recusa antiga.');

      componente.escolherRegraCalculo('CLASSIFICACAO_IMPORTADA|1.0');
      fixture.detectChanges();

      expect(campo()).toBeNull();
      expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBeNull();
    });

    it('o texto que não é número recusa o passo e o erro descreve o campo', () => {
      passoValidoComEscala('cem');

      const validacao = componente.validar();
      fixture.detectChanges();

      expect(validacao.valid).toBe(false);
      expect(campo().getAttribute('aria-invalid')).toBe('true');
      expect(campo().getAttribute('aria-describedby')).toBe(
        'f-escala-nota-final-erro f-escala-nota-final-dica',
      );
      expect(erro()).toContain('Use apenas números');
    });

    it('a recusa da gravação aparece no campo e some quando o valor muda', () => {
      passoValidoComEscala('0');

      store.classificacao.recusaDaEscalaDaNotaFinal.set(
        'A escala da nota final deve ser um número maior que zero.',
      );
      fixture.detectChanges();
      expect(erro()).toBe('A escala da nota final deve ser um número maior que zero.');
      expect(campo().getAttribute('aria-invalid')).toBe('true');

      componente.alterarEscalaNotaFinal('10');
      fixture.detectChanges();
      expect(erro()).toBeUndefined();
    });

    it('a recusa das casas decimais aparece junto do campo e some quando o valor muda', () => {
      passoValidoComEscala('10');
      store.classificacao.recusaDasCasasArredondamento.set('Casas acima do permitido.');
      fixture.detectChanges();
      const casas = tela().querySelector('#f-casas');
      expect(casas?.getAttribute('aria-invalid')).toBe('true');
      expect(casas?.getAttribute('aria-describedby')).toBe('f-casas-erro');
      expect(tela().querySelector('#f-casas-erro')?.textContent).toContain('Casas acima');

      componente.alterarCasasArredondamento('3');
      fixture.detectChanges();
      expect(tela().querySelector('#f-casas-erro')).toBeNull();
    });

    it('a recusa da escala sobrevive a alternar o ENEM, que não a julgou', () => {
      passoValidoComEscala('0');
      store.classificacao.recusaDaEscalaDaNotaFinal.set('A escala deve ser maior que zero.');

      componente.alternarBaseadoEmEnem(true);

      expect(store.classificacao.recusaDaEscalaDaNotaFinal()).toBe(
        'A escala deve ser maior que zero.',
      );
    });

    it('a pendência de publicação aparece no campo vazio e não no preenchido', () => {
      passoValidoComEscala('');
      store.classificacao.pendenciasDaConferencia.set([
        'classificacao_escala_nota_final_nao_declarada',
      ]);
      fixture.detectChanges();
      expect(erro()).toBe('Declare a escala da nota final para publicar o processo.');

      componente.alterarEscalaNotaFinal('100');
      fixture.detectChanges();
      expect(erro()).toBeUndefined();
    });

    it('em consulta, exibe a faixa da nota final congelada', () => {
      passoValidoComEscala('1000');
      store.remoteSnapshot.set({
        situacao: {
          codigo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
          rotulo: SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        },
      } as never);
      fixture.detectChanges();

      expect((fixture.nativeElement as HTMLElement).textContent).toContain('0 a 1000');
    });
  });

  describe('edições do ENEM aceitas', () => {
    function processoDeInscricaoComEnem(edicoesEnem: readonly string[]): void {
      store.patchObjectSection('identificacao', {
        origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
      });
      store.patchObjectSection('classificacao', { baseadoEmEnem: true, edicoesEnem });
      fixture.detectChanges();
      for (const requisicao of controller.match(() => true)) requisicao.flush([]);
      fixture.detectChanges();
    }

    const campoDoAno = (): HTMLInputElement =>
      (fixture.nativeElement as HTMLElement).querySelector('#f-edicao-enem') as HTMLInputElement;

    it('não exige edição escolhida para validar a classificação', () => {
      processoDeInscricaoComEnem([]);

      const validacao = componente.validar();
      fixture.detectChanges();

      expect(validacao.messages ?? []).not.toContain('Escolha ao menos uma edição do ENEM aceita.');
      expect(campoDoAno().getAttribute('aria-invalid')).toBeNull();
    });
  });
});

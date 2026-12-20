import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import type { ProcessoSeletivoDto } from '@uniplus/shared-data/selecao';
import { apiOk } from '@uniplus/shared-core/http';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IDS_DO_MOTIVO_DA_EDICAO } from './editor/motivos-da-edicao-do-processo';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';
import { ConducaoDoWizard } from './editor/conducao-do-wizard.service';
import { ReleituraDoSnapshot } from './wizard/shared/releitura-do-snapshot.service';

describe('Repetição da gravação no assistente', () => {
  beforeEach(configurarPagina);

  async function prepararRepeticao(comFalhaNaLeitura = false) {
    const montagem = montarPagina();
    const gravacao = montagem.fixture.debugElement.injector.get(GravacaoDoProcesso);
    const releitura = montagem.fixture.debugElement.injector.get(ReleituraDoSnapshot);
    vi.spyOn(releitura, 'reler').mockResolvedValue(comFalhaNaLeitura ? 'falhou' : 'lida');
    const falha = errorResult(mockProblemDetails({ status: 503, code: 'erro' }));
    let tentativas = 0;
    await gravacao.gravarPasso(
      'taxa',
      { valor: 1 },
      () => of(++tentativas === 1 ? falha : apiOk(undefined, 204, new HttpHeaders())),
      'Pagamento',
    );
    montagem.fixture.detectChanges();
    return { ...montagem, releitura };
  }

  function botaoDeRepeticao(fixture: ReturnType<typeof montarPagina>['fixture']) {
    return [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find((elemento) =>
      elemento.textContent?.includes('Repetir a gravação'),
    );
  }

  async function clicarEEsperar(fixture: ReturnType<typeof montarPagina>['fixture']) {
    const pagina = fixture.componentInstance as unknown as { repetirGravacao: () => Promise<void> };
    const avancar = vi.spyOn(pagina, 'repetirGravacao');
    botaoDeRepeticao(fixture)?.click();
    await avancar.mock.results[0].value;
  }

  function verificarResultadoComFoco(
    fixture: ReturnType<typeof montarPagina>['fixture'],
    store: ReturnType<typeof montarPagina>['store'],
  ): void {
    fixture.detectChanges();
    vi.runAllTimers();
    const resultado = (fixture.nativeElement as HTMLElement).querySelector(
      `#${IDS_DO_MOTIVO_DA_EDICAO.leituraPendente}`,
    );
    expect(resultado?.getAttribute('role')).toBe('status');
    expect(resultado?.textContent).toContain(
      'Foi concluída a gravação: A taxa de inscrição. Falta gravar novamente o passo Pagamento',
    );
    expect(document.activeElement).toBe(resultado);
    expect(store.aceitaEdicao()).toBe(true);
  }

  it('mantém a navegação e leva o foco ao resultado após reler', async () => {
    const { fixture, store, releitura } = await prepararRepeticao();
    expect(store.aceitaEdicao()).toBe(false);
    store.goTo(2);
    expect(store.passoAtual()).toBe(2);
    fixture.detectChanges();
    expect(botaoDeRepeticao(fixture)).toBeDefined();
    vi.useFakeTimers();
    await clicarEEsperar(fixture);
    expect(releitura.reler).toHaveBeenCalled();
    verificarResultadoComFoco(fixture, store);
    vi.useRealTimers();
  });
  it.each(['Fórmula e precisão', 'Eliminação'])(
    'informa o passo de origem %s após a repetição',
    async (passo) => {
      const { fixture } = montarPagina();
      const gravacao = fixture.debugElement.injector.get(GravacaoDoProcesso);
      vi.spyOn(fixture.debugElement.injector.get(ReleituraDoSnapshot), 'reler').mockResolvedValue(
        'lida',
      );
      const falha = errorResult(mockProblemDetails({ status: 503, code: 'erro' }));
      let tentativas = 0;
      await gravacao.gravarPasso(
        'classificacao',
        {},
        () => of(++tentativas === 1 ? falha : apiOk(undefined, 204, new HttpHeaders())),
        passo,
      );
      fixture.detectChanges();
      await clicarEEsperar(fixture);
      fixture.detectChanges();
      expect(fixture.nativeElement.textContent).toContain(
        `Falta gravar novamente o passo ${passo}`,
      );
    },
  );

  it('mantém a edição bloqueada quando a releitura falha', async () => {
    const { fixture, store } = await prepararRepeticao(true);
    await clicarEEsperar(fixture);
    fixture.detectChanges();
    expect(store.aceitaEdicao()).toBe(false);
    expect(fixture.nativeElement.textContent).toContain('Não foi possível reler o processo');
  });

  it('permite tentar a leitura novamente e libera a edição', async () => {
    const { fixture, store, releitura } = await prepararRepeticao(true);
    await clicarEEsperar(fixture);
    expect(store.aceitaEdicao()).toBe(false);
    vi.mocked(releitura.reler).mockResolvedValue('lida');
    fixture.detectChanges();
    const pagina = fixture.componentInstance as unknown as { tentarReleitura: () => Promise<void> };
    const tentativa = vi.spyOn(pagina, 'tentarReleitura');
    const botao = [...(fixture.nativeElement as HTMLElement).querySelectorAll('button')].find(
      (elemento) => elemento.textContent?.includes('Tentar leitura novamente'),
    );
    expect(botao).toBeDefined();
    botao?.click();
    await tentativa.mock.results[0].value;
    expect(store.aceitaEdicao()).toBe(true);
  });

  async function gravarPartesAntesDaRecusa(gravacao: GravacaoDoProcesso) {
    const sucesso = apiOk(undefined, 204, new HttpHeaders());
    const falha = errorResult(mockProblemDetails({ status: 503 }));
    const recusa = errorResult(mockProblemDetails({ status: 422, detail: 'Dados inválidos.' }));
    let tentativas = 0;
    await gravacao.gravarPasso('distribuicao', {}, () => of(sucesso), 'Vagas');
    await gravacao.gravarPasso(
      'opcoesDeCurso',
      {},
      () => of(++tentativas === 1 ? falha : recusa),
      'Vagas',
    );
    return { valid: false };
  }

  async function prepararRecusaComPartes() {
    const montagem = montarPagina();
    const injetor = montagem.fixture.debugElement.injector;
    const gravacao = injetor.get(GravacaoDoProcesso);
    vi.spyOn(injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    const passo = {
      validar: () => ({ valid: true }),
      persistir: () => gravarPartesAntesDaRecusa(gravacao),
    };
    await injetor
      .get(ConducaoDoWizard)
      .persistirEmSequencia(passo, { confirmadaPeloOperador: false }, 'Vagas');
    return montagem;
  }

  it('informa as partes gravadas antes da recusa final', async () => {
    const { fixture } = await prepararRecusaComPartes();
    fixture.detectChanges();
    await clicarEEsperar(fixture);
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Já foi gravado: A distribuição de vagas');
    expect(texto).toContain('Dados inválidos.');
    expect(texto).toContain('Grave novamente o passo Vagas');
  });

  function prepararDesempatePendente(montagem: ReturnType<typeof montarPagina>): void {
    montagem.store.classificacao.desempatePendenteDeGravacao.set(true);
    montagem.store.classificacao.registrarLida({
      resolucaoPesoAreaEnem: 'Resolução',
      quadroPesoAreaEnem: [
        {
          grupoAreaEnem: { codigo: 'G', rotulo: 'Grupo' },
          baseLegal: 'Anexo',
          areas: [{ codigo: 'REDACAO', rotulo: 'Redação', peso: 2, corte: null }],
        },
      ],
    } as unknown as ProcessoSeletivoDto['classificacao']);
  }

  function passosComDesempateSemResposta(gravacao: GravacaoDoProcesso) {
    const sucesso = apiOk(undefined, 204, new HttpHeaders());
    const falha = errorResult(mockProblemDetails({ status: 503 }));
    const recusa = errorResult(mockProblemDetails({ status: 422, detail: 'Critérios inválidos.' }));
    let tentativas = 0;
    const formula = {
      validar: () => ({ valid: true }),
      persistir: async () => {
        await gravacao.gravarPasso('classificacao', {}, () => of(sucesso), 'Fórmula e precisão');
        return { valid: true };
      },
    };
    const desempate = {
      validar: () => ({ valid: true }),
      gravarAposAClassificacao: async () => {
        await gravacao.gravarPasso(
          'desempate',
          {},
          () => of(++tentativas === 1 ? falha : recusa),
          'Desempate',
        );
        return { valid: false, messages: ['Falha'] };
      },
    };
    return { formula, desempate };
  }

  async function prepararRecusaDoDesempate() {
    const montagem = montarPagina();
    const injetor = montagem.fixture.debugElement.injector;
    const conducao = injetor.get(ConducaoDoWizard);
    const { formula, desempate } = passosComDesempateSemResposta(injetor.get(GravacaoDoProcesso));
    prepararDesempatePendente(montagem);
    montagem.store.goTo(5);
    vi.spyOn(injetor.get(ReleituraDoSnapshot), 'reler').mockResolvedValue('lida');
    conducao.conectar(signal([formula, desempate]));
    await conducao.gravarEAvancar(formula);
    return montagem;
  }

  it('informa a classificação gravada quando a repetição do desempate é recusada', async () => {
    const { fixture } = await prepararRecusaDoDesempate();
    fixture.detectChanges();
    await clicarEEsperar(fixture);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Já foi gravado: A classificação');
    expect(fixture.nativeElement.textContent).toContain('Critérios inválidos.');
  });

  async function prepararRecusa() {
    const { fixture, store } = montarPagina();
    const gravacao = fixture.debugElement.injector.get(GravacaoDoProcesso);
    vi.spyOn(fixture.debugElement.injector.get(ReleituraDoSnapshot), 'reler').mockResolvedValue(
      'lida',
    );
    const falha = errorResult(mockProblemDetails({ status: 503, code: 'erro' }));
    const recusa = errorResult(
      mockProblemDetails({ status: 422, code: 'recusa', detail: 'Valor inválido.' }),
    );
    let tentativas = 0;
    await gravacao.gravarPasso(
      'taxa',
      {},
      () => of(++tentativas === 1 ? falha : recusa),
      'Pagamento',
    );
    return { fixture, store };
  }

  it('mostra o motivo da recusa e limpa o resultado ao trocar de processo', async () => {
    const { fixture, store } = await prepararRecusa();
    fixture.detectChanges();
    await clicarEEsperar(fixture);
    fixture.detectChanges();
    const resultado = (fixture.nativeElement as HTMLElement).querySelector(
      `#${IDS_DO_MOTIVO_DA_EDICAO.leituraPendente}`,
    );
    expect(resultado?.getAttribute('role')).toBe('alert');
    expect(resultado?.textContent).toContain('Valor inválido.');
    expect(resultado?.textContent).toContain('Grave novamente o passo Pagamento');
    store.reset();
    fixture.detectChanges();
    expect(resultado?.textContent).toBe('');
    expect(resultado?.getAttribute('role')).toBe('status');
  });
});

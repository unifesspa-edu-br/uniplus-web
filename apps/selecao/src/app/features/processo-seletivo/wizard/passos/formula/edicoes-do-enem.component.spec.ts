import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { ProblemI18nService } from '@uniplus/shared-core/http';
import { ReleituraDoSnapshot } from '../../shared/releitura-do-snapshot.service';
import { CadastroInicial } from '../../shared/cadastro-inicial.service';
import { NotasDoEnemApi, OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { HttpHeaders } from '@angular/common/http';
import { leiaute } from '../../../notas-do-enem/notas-do-enem.testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GravacaoDasEdicoes } from '../classificacao/gravacao-das-edicoes.service';
import { respostaRecusada } from '../classificacao/gravacao-das-edicoes.testing';
import { MOSTRAR_RECUSA_DO_PASSO } from '../../shared/recusas/mostrar-recusa-do-passo';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { EdicoesDoEnemComponent } from './edicoes-do-enem.component';

describe('EdicoesDoEnemComponent', () => {
  let fixture: ComponentFixture<EdicoesDoEnemComponent>;
  let store: ProcessoSeletivoStore;
  const mostrarRecusa = vi.fn();

  const elemento = (seletor: string): HTMLElement | null =>
    (fixture.nativeElement as HTMLElement).querySelector(seletor);
  const campoDoAno = (): HTMLInputElement => elemento('#f-edicao-enem') as HTMLInputElement;

  function iniciar(edicoesEnem: readonly string[]): void {
    store.patchObjectSection('classificacao', { baseadoEmEnem: true, edicoesEnem });
    fixture.detectChanges();
  }

  function iniciarInscricaoPropria(edicoesEnem: readonly string[]): void {
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    iniciar(edicoesEnem);
  }

  beforeEach(() => {
    mostrarRecusa.mockReset();
    TestBed.configureTestingModule({
      providers: [
        ProcessoSeletivoStore,
        GravacaoDasEdicoes,
        {
          provide: ReleituraDoSnapshot,
          useValue: {
            gravando: (gravar: () => Promise<unknown>) => gravar(),
            descartarLeiturasEmCurso: () => undefined,
          },
        },
        {
          provide: NotasDoEnemApi,
          useValue: {
            listarLeiautes: vi.fn().mockReturnValue(
              of({
                ok: true,
                data: [leiaute('retorno', 'RETORNO', { primeiraEdicaoAtendida: 1990 })],
                status: 200,
                headers: new HttpHeaders(),
              }),
            ),
          },
        },
        { provide: CadastroInicial, useValue: {} },
        { provide: MOSTRAR_RECUSA_DO_PASSO, useValue: mostrarRecusa },
        { provide: ProblemI18nService, useValue: {} },
      ],
    });
    store = TestBed.inject(ProcessoSeletivoStore);
    fixture = TestBed.createComponent(EdicoesDoEnemComponent);
  });

  it('acrescenta a edição digitada ao rascunho da classificação', () => {
    iniciar(['2024']);

    campoDoAno().value = '2025';
    campoDoAno().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (elemento('button.btn--secondary') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(store.draft().classificacao.edicoesEnem).toEqual(['2024', '2025']);
    expect(campoDoAno().value).toBe('');
  });

  const aviso = (): HTMLElement | null => elemento('[role="status"] .alert--warning');

  function acrescentar(ano: string): void {
    campoDoAno().value = ano;
    campoDoAno().dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (elemento('button.btn--secondary') as HTMLButtonElement).click();
    fixture.detectChanges();
  }

  it('aceita uma edição coberta pelo leiaute de retorno', () => {
    iniciar([]);
    acrescentar('1990');
    expect(store.draft().classificacao.edicoesEnem).toEqual(['1990']);
  });

  it.each(['123', '12345'])('recusa um ano com quantidade incorreta de algarismos: %s', (ano) => {
    iniciar([]);
    acrescentar(ano);
    expect(store.draft().classificacao.edicoesEnem).toEqual([]);
    expect(elemento('#edicoes-enem-recusa')?.textContent?.trim()).toBe(
      'Informe o ano com 4 algarismos.',
    );
    expect(campoDoAno().getAttribute('aria-invalid')).toBe('true');
    expect(campoDoAno().getAttribute('aria-describedby')).toContain('edicoes-enem-recusa');
  });

  it('aguarda a leitura e permite tentar novamente após falha', async () => {
    const api = TestBed.inject(NotasDoEnemApi);
    const pendente = new Subject<never>();
    vi.spyOn(api, 'listarLeiautes')
      .mockClear()
      .mockReturnValueOnce(pendente)
      .mockReturnValueOnce(
        of({
          ok: true,
          data: [],
          status: 200,
          headers: new HttpHeaders(),
        }),
      );
    const outra = TestBed.createComponent(EdicoesDoEnemComponent);
    outra.detectChanges();
    expect(outra.nativeElement.textContent).toContain('Carregando os leiautes');
    expect(outra.nativeElement.textContent).not.toContain('Nenhum leiaute');
    pendente.error(new Error('falha'));
    outra.detectChanges();
    expect(outra.nativeElement.textContent).toContain('Não foi possível carregar');
    expect(outra.nativeElement.textContent).not.toContain('Nenhum leiaute');
    const botao = Array.from(
      outra.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
    ).find((item) => item.textContent?.includes('Tentar novamente'));
    expect(botao).toBeDefined();
    if (!botao) throw new Error('Botão Tentar novamente não encontrado');
    botao.click();
    outra.detectChanges();
    expect(api.listarLeiautes).toHaveBeenLastCalledWith('RETORNO');
    expect(api.listarLeiautes).toHaveBeenCalledTimes(2);
    expect(outra.nativeElement.textContent).toContain('Tentando novamente');
    await vi.waitFor(() => {
      outra.detectChanges();
      expect(outra.nativeElement.textContent).not.toContain('Não foi possível carregar');
    });
    expect(outra.nativeElement.textContent).toContain('Nenhum leiaute de retorno disponível');
    outra.destroy();
  });

  it('recusa uma edição repetida sem mostrar o ano na mensagem', () => {
    iniciar(['1990']);
    acrescentar('1990');
    expect(store.draft().classificacao.edicoesEnem).toEqual(['1990']);
    expect(elemento('#edicoes-enem-recusa')?.textContent?.trim()).toBe(
      'Esta edição já está na lista.',
    );
  });

  it('avisa que a edição acrescentada ainda não foi gravada e deixa de avisar depois da gravação', () => {
    iniciarInscricaoPropria(['2024']);
    store.classificacao.edicoesGravadas.set(['2024']);
    fixture.detectChanges();
    expect(elemento('[role="status"]')).not.toBeNull();
    expect(aviso()).toBeNull();

    acrescentar('2025');
    expect(aviso()?.textContent).toContain('ainda não foram gravadas no processo');

    store.classificacao.edicoesGravadas.set(['2024', '2025']);
    fixture.detectChanges();
    expect(aviso()).toBeNull();
  });

  it('não avisa no processo só para consulta', () => {
    iniciarInscricaoPropria(['2024']);
    store.publicacaoNaoConfirmada.set(true);
    fixture.detectChanges();

    expect(store.edicaoPermitida()).toBe(false);
    expect(aviso()).toBeNull();
  });

  it('a recusa do servidor às edições aparece junto da lista e descreve o campo do ano', () => {
    iniciar(['2026']);

    store.classificacao.recusaDasEdicoesDoEnem.set('A edição informada não é aceita.');
    fixture.detectChanges();

    expect(elemento('#edicoes-enem-servidor')?.textContent?.trim()).toBe(
      'A edição informada não é aceita.',
    );
    expect(campoDoAno().getAttribute('aria-describedby')).toContain('edicoes-enem-servidor');
  });
  it('bloqueia a gravação até a classificação baseada no ENEM ser gravada', () => {
    iniciarInscricaoPropria(['2024']);
    const botao = (): HTMLButtonElement =>
      Array.from(
        fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>,
      ).find((elemento) =>
        elemento.textContent?.includes('Gravar edições do ENEM'),
      ) as HTMLButtonElement;
    expect(botao().matches('[disabled], :not([aria-disabled="true"])')).toBe(false);
    expect(botao().getAttribute('aria-describedby')).toBe('edicoes-indisponivel');
    expect(elemento('#edicoes-indisponivel')?.textContent).toContain('Grave uma classificação');
    store.classificacao.baseadaEmEnemGravada.set(true);
    fixture.detectChanges();
    expect(botao().hasAttribute('aria-disabled')).toBe(false);
  });

  function prepararEnvioPendente() {
    let concluir!: (valor: { ok: true }) => void;
    const definir = vi.fn().mockReturnValue(new Promise((resolve) => (concluir = resolve)));
    Object.assign(TestBed.inject(CadastroInicial), { definirOpcoesDeclaradas: definir });
    store.processoSeletivoId.set('processo');
    store.classificacao.baseadaEmEnemGravada.set(true);
    iniciarInscricaoPropria(['2024']);
    return { definir, concluir: () => concluir({ ok: true }) };
  }

  it('mantém o envio bloqueado ao sair e voltar ao passo', async () => {
    const pendente = prepararEnvioPendente();
    const envio = fixture.debugElement.injector.get(GravacaoDasEdicoes).gravar();
    fixture.destroy();
    fixture = TestBed.createComponent(EdicoesDoEnemComponent);
    fixture.detectChanges();
    const gravacao = fixture.debugElement.injector.get(GravacaoDasEdicoes);
    const botao = elemento('button.btn--primary') as HTMLButtonElement;
    expect(botao.textContent).toContain('Gravando');
    expect(botao.matches('[disabled], :not([aria-disabled="true"])')).toBe(false);
    await gravacao.gravar();
    expect(pendente.definir).toHaveBeenCalledTimes(1);
    pendente.concluir();
    await envio;
  });

  it('avisa quando apenas o máximo difere do gravado', () => {
    iniciarInscricaoPropria(['2024']);
    store.classificacao.edicoesGravadas.set(['2024']);
    store.classificacao.quantidadeMaximaDeEdicoesGravada.set(1);
    store.patchObjectSection('classificacao', { quantidadeMaximaDeEdicoesEnem: 2 });
    fixture.detectChanges();
    expect(aviso()).not.toBeNull();
  });
  function clicar(texto: string): void {
    Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
      .find((botao) => botao.textContent?.trim() === texto)
      ?.click();
    fixture.detectChanges();
  }

  async function gravarRecusada(): Promise<void> {
    const definir = vi.fn().mockResolvedValue(
      respostaRecusada({
        errors: [
          { code: 'ano', field: 'opcoes[0].codigo', message: 'Ano recusado' },
          { code: 'maximo', field: 'quantidadeMaximaDeEscolhas', message: 'Máximo recusado' },
          { code: 'geral', message: 'Recusa geral' },
        ],
      }),
    );
    Object.assign(TestBed.inject(CadastroInicial), { definirOpcoesDeclaradas: definir });
    store.processoSeletivoId.set('processo');
    store.classificacao.baseadaEmEnemGravada.set(true);
    iniciarInscricaoPropria(['2024']);
    clicar('Gravar edições do ENEM');
    clicar('Gravar edições');
    await vi.waitFor(() => expect(mostrarRecusa).toHaveBeenCalled());
    fixture.detectChanges();
  }

  it('marca os campos recusados e entrega a lista completa à caixa do passo', async () => {
    await gravarRecusada();

    expect(mostrarRecusa.mock.calls[0][0].messages).toEqual([
      'ENEM 2024: Ano recusado (código ano)',
      'Quantidade máxima de edições: Máximo recusado (código maximo)',
      'Recusa geral (código geral)',
    ]);
    const item = elemento('li') as HTMLElement;
    expect(item.textContent).toContain('Ano recusado');
    expect(elemento('#maximo-edicoes-recusa')?.textContent?.trim()).toBe('Máximo recusado');
    expect(elemento('#f-maximo-edicoes')?.getAttribute('aria-invalid')).toBe('true');
    expect(fixture.nativeElement.textContent).not.toContain('Recusa geral');
  });

  it('associa um rótulo a cada campo', () => {
    iniciarInscricaoPropria(['2024']);

    expect(elemento('label[for="f-edicao-enem"]')).not.toBeNull();
    expect(elemento('label[for="f-maximo-edicoes"]')).not.toBeNull();
    expect(elemento('#maximo-edicoes-recusa')?.getAttribute('role')).toBe('alert');
  });

  describe('ids que descrevem o campo do ano', () => {
    beforeEach(() => iniciar(['2026']));

    function descritoPorDoCampoDoAno(): string | null {
      const campo = (fixture.nativeElement as HTMLElement).querySelector('#f-edicao-enem');
      expect(campo).not.toBeNull();
      return campo?.getAttribute('aria-describedby') ?? null;
    }

    function digitarAnoInvalido(): void {
      const campo = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        '#f-edicao-enem',
      );
      expect(campo).not.toBeNull();
      if (campo === null) return;
      campo.value = '123';
      campo.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (fixture.nativeElement as HTMLElement)
        .querySelector<HTMLButtonElement>('button.btn--secondary')
        ?.click();
      fixture.detectChanges();
    }

    it('cita a ajuda e o catálogo, nessa ordem, quando não há recusa', () => {
      expect(descritoPorDoCampoDoAno()).toBe('edicoes-enem-ajuda edicoes-catalogo');
    });

    it('acrescenta a recusa do ano depois do catálogo', () => {
      digitarAnoInvalido();
      expect(descritoPorDoCampoDoAno()).toBe(
        'edicoes-enem-ajuda edicoes-catalogo edicoes-enem-recusa',
      );
    });

    it('acrescenta a recusa do servidor depois do catálogo', () => {
      store.classificacao.recusaDasEdicoesDoEnem.set('A edição informada não é aceita.');
      fixture.detectChanges();
      expect(descritoPorDoCampoDoAno()).toBe(
        'edicoes-enem-ajuda edicoes-catalogo edicoes-enem-servidor',
      );
    });

    it('cita a recusa do ano e depois a do servidor quando as duas existem', () => {
      digitarAnoInvalido();
      store.classificacao.recusaDasEdicoesDoEnem.set('A edição informada não é aceita.');
      fixture.detectChanges();
      expect(descritoPorDoCampoDoAno()).toBe(
        'edicoes-enem-ajuda edicoes-catalogo edicoes-enem-recusa edicoes-enem-servidor',
      );
    });
  });
});

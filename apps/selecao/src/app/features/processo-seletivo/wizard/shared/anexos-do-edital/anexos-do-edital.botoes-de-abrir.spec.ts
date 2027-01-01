import { SELECAO_BASE_PATH as BASE_DA_LEITURA } from '@uniplus/shared-data/selecao';
import { LeituraDoAtoPublicado } from '../leitura-do-ato-publicado';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { DocumentosEAtosDoProcessoApi } from '@uniplus/shared-data/selecao';
import { of, Subject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { NumeracaoDasRespostasRecusadas } from '../recusas/numeracao-das-respostas-recusadas';
import { AlteracoesDaListaDeAnexos } from './alteracoes-da-lista-de-anexos.service';
import { AnexosDoEditalComponent } from './anexos-do-edital.component';
import { anexoDoServidor } from './anexos-do-edital.component.testing';
import { ListaDeAnexosDoRascunho } from './lista-de-anexos-do-rascunho.service';
import { TrocaDeOrdemDosAnexos } from './troca-de-ordem-dos-anexos.service';

const resposta = new Subject<never>();
const api = {
  listarAnexosDoEdital: vi.fn(() =>
    of({
      ok: true,
      data: [anexoDoServidor('a', 'cronograma.pdf', 1), anexoDoServidor('b', 'formulario.pdf', 2)],
    }),
  ),
  obterAcessoDocumentoAPublicar: vi.fn(() => resposta),
};

async function montar(consulta: boolean) {
  const store = TestBed.inject(ProcessoSeletivoStore);
  store.processoSeletivoId.set('processo');
  store.passoAtual.set(store.totalDePassos - 1);
  const fixture = TestBed.createComponent(AnexosDoEditalComponent);
  fixture.detectChanges();
  await new Promise((resolve) => setTimeout(resolve, 0));
  store.publicacaoNaoConfirmada.set(consulta);
  fixture.detectChanges();
  return fixture;
}

function botoesDeAbertura(host: HTMLElement): HTMLButtonElement[] {
  return [...host.querySelectorAll<HTMLButtonElement>('button[aria-label*="abre em nova aba"]')];
}

function conferirNomes(botoes: HTMLButtonElement[], consulta: boolean): string[] {
  const verbo = consulta ? 'Abrir' : 'Conferir';
  const nomes = consulta ? ['cronograma', 'formulario'] : ['cronograma.pdf', 'formulario.pdf'];
  expect(botoes.map((b) => b.getAttribute('aria-label'))).toEqual(
    nomes.map((n) => `${verbo} o anexo ${n} (abre em nova aba)`),
  );
  return nomes;
}

describe('nomes dos botões de abertura dos anexos', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  beforeEach(() => {
    vi.spyOn(window, 'open').mockReturnValue({} as Window);
    TestBed.configureTestingModule({
      imports: [AnexosDoEditalComponent],
      providers: [
        LeituraDoAtoPublicado,
        { provide: BASE_DA_LEITURA, useValue: 'http://localhost:5000' },
        ProcessoSeletivoStore,
        ListaDeAnexosDoRascunho,
        AlteracoesDaListaDeAnexos,
        TrocaDeOrdemDosAnexos,
        NumeracaoDasRespostasRecusadas,
        provideHttpClient(),
        { provide: DocumentosEAtosDoProcessoApi, useValue: api },
        { provide: PermissoesService, useValue: { tem: () => true } },
      ],
    });
  });

  it.each([false, true])(
    'anuncia a abertura e bloqueia os demais (consulta: %s)',
    async (consulta) => {
      const fixture = await montar(consulta);
      const botoes = botoesDeAbertura(fixture.nativeElement as HTMLElement);
      const nomes = conferirNomes(botoes, consulta);
      botoes[0].click();
      fixture.detectChanges();
      expect(botoes[0].textContent?.trim()).toBe('Abrindo…');
      expect(botoes[0].getAttribute('aria-label')).toBe(
        `Abrindo… o anexo ${nomes[0]} (abre em nova aba)`,
      );
      expect(botoes.every((b) => b.disabled)).toBe(true);
    },
  );
});

import { HttpHeaders } from '@angular/common/http';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { apiFailure } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { RascunhosDeProcessosSeletivosApi } from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { aguardar } from './apoio-da-tela-de-publicacao.testing';
import { DocumentoCorrigidoGuardado } from './documento-corrigido-guardado';
import { ExclusaoDoRascunhoComponent } from './exclusao-do-rascunho.component';
import { OperacoesDePublicacaoDoRascunho } from './operacoes-de-publicacao-do-rascunho';
import { RascunhoAbertoService } from './rascunho-aberto.service';

function configurar(code: string) {
  const recusa = {
    status: 409,
    code,
    title: 'Título da API',
    type: 'about:blank',
    traceId: '',
  };
  TestBed.configureTestingModule({
    providers: [
      DocumentoCorrigidoGuardado,
      provideRouter([]),
      {
        provide: ProcessoSeletivoStore,
        useValue: {
          processoSeletivoId: signal('exemplo'),
          geracao: signal(0),
          salvando: signal(false),
          operacaoEmAndamento: signal(false),
          draft: signal({ identificacao: { uploads: [] }, publicacao: { anexos: [] } }),
        },
      },
      {
        provide: RascunhoAbertoService,
        useValue: {
          estado: signal({ tipo: 'aberto', etag: '"1"' }),
          revisaoDivergente: signal(false),
          atualizando: signal(false),
          registrarRecusa: () => undefined,
        },
      },
      {
        provide: OperacoesDePublicacaoDoRascunho,
        useValue: { aguardaConfirmacao: signal(false), envio: signal({ tipo: 'nao-enviada' }) },
      },
      {
        provide: RascunhosDeProcessosSeletivosApi,
        useValue: { excluir: () => of(apiFailure(recusa, 409, new HttpHeaders())) },
      },
      { provide: NotificationService, useValue: {} },
    ],
  });
}

async function excluirERecusar(code: string) {
  configurar(code);
  const fixture = TestBed.createComponent(ExclusaoDoRascunhoComponent);
  const tela = fixture.nativeElement as HTMLElement;
  document.body.append(tela);
  fixture.detectChanges();
  tela.querySelector<HTMLButtonElement>('button')?.click();
  fixture.detectChanges();
  tela.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
  await aguardar();
  fixture.detectChanges();
  return tela;
}

describe('Excluir um processo importado que já virou processo', () => {
  it.each(['ja_publicado', 'ja_cadastrado'])(
    'mostra a mensagem e o link na recusa %s',
    async (caso) => {
      const tela = await excluirERecusar(`uniplus.selecao.rascunho_de_processo_seletivo.${caso}`);
      expect(tela.textContent).toContain('Título da API');
      const link = tela.querySelector('a[href="/processo-seletivo/exemplo"]');
      expect(link?.textContent).toContain('Ver processo seletivo');
    },
  );
});

import { MENSAGEM_SEM_RESPOSTA } from '@uniplus/shared-core/http';
import { FalhaDaApiComponent } from '../recusas-do-documento/falha-da-api.component';
import { Component, input, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { describe, expect, it, vi } from 'vitest';
import { PermissoesService } from '@uniplus/shared-auth/bootstrap';
import { ProcessoSeletivoStore } from '../wizard/processo-seletivo.store';
import { EnvioDoEdital } from '../wizard/shared/envio-do-edital.service';
import { RecusasDaPublicacao } from '../wizard/shared/recusas/recusas-da-publicacao.service';
import { PublicacaoDoProcesso } from '../wizard/passos/revisao/servicos/publicacao-do-processo.service';
import { PublicacaoDoRascunhoComponent } from './publicacao-do-rascunho.component';

@Component({ selector: 'sel-anexo-edital', template: '' })
class AnexoSimulado {}
@Component({ selector: 'sel-anexos-do-edital', template: '' })
class AnexosSimulados {
  readonly publicado = input(false);
  readonly atoId = input<string | null>(null);
  readonly recusas = input<unknown>();
  readonly idsDosAnexosNaRecusa = input<unknown>();
}
@Component({ selector: 'sel-ato-da-publicacao', template: '' })
class AtoSimulado {
  readonly comAtalhoParaOPasso = input(true);
}
@Component({ selector: 'sel-recusas-da-publicacao', template: '' })
class RecusasSimuladas {
  readonly comAtalhoParaOPasso = input(true);
}

@Component({ selector: 'sel-acao-de-publicar-rascunho', template: '' })
class AcaoSimulada {
  readonly motivoDoImpedimento = input<string | null>(null);
}

const problema = {
  type: 'https://exemplo.test/uniplus.selecao.recusado',
  title: 'Acesso recusado',
  detail: 'Detalhe completo',
  code: 'uniplus.selecao.recusado',
  status: 403,
  traceId: '',
};

async function montar(status: number, permissao = true, code = problema.code) {
  const listarDocumentos = vi
    .fn()
    .mockResolvedValue(
      status === 200
        ? { ok: true, data: [], headers: new HttpHeaders() }
        : { ok: false, status, problem: { ...problema, status, code } },
    );
  const projetarSecao = vi.fn();
  const documentosParaEscolha = signal([]);
  TestBed.configureTestingModule({
    providers: [
      { provide: PermissoesService, useValue: { tem: () => permissao } },
      {
        provide: ProcessoSeletivoStore,
        useValue: { processoSeletivoId: signal('exemplo'), projetarSecao, documentosParaEscolha },
      },
      { provide: EnvioDoEdital, useValue: { listarDocumentos } },
      {
        provide: PublicacaoDoProcesso,
        useValue: { jaPublicado: signal(false), atoVigenteId: signal(null) },
      },
      {
        provide: RecusasDaPublicacao,
        useValue: {
          recusas: signal([]),
          rascunhoAlterado: signal(false),
          idsDosAnexosNaRecusa: signal([]),
        },
      },
    ],
  });
  TestBed.overrideComponent(PublicacaoDoRascunhoComponent, {
    set: {
      imports: [
        AnexoSimulado,
        AnexosSimulados,
        AtoSimulado,
        RecusasSimuladas,
        AcaoSimulada,
        FalhaDaApiComponent,
      ],
    },
  });
  const tela = TestBed.createComponent(PublicacaoDoRascunhoComponent);
  tela.detectChanges();
  await tela.whenStable();
  tela.detectChanges();
  return { tela, listarDocumentos, projetarSecao };
}

describe('permissão para publicação do rascunho', () => {
  it.each([
    ['uniplus.client.unexpected_response', MENSAGEM_SEM_RESPOSTA],
    ['uniplus.selecao.recusado', problema.title],
  ])('escolhe o texto da falha: %s', async (code, esperado) => {
    const { tela } = await montar(503, true, code);
    expect(tela.nativeElement.textContent).toContain(esperado);
  });

  it('mostra as seções e preenche os documentos ao receber 200', async () => {
    const { tela, projetarSecao } = await montar(200);
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.textContent).toContain('Publicação');
    expect(elemento.querySelector('sel-anexo-edital')).not.toBeNull();
    expect(elemento.querySelector('sel-anexos-do-edital')).not.toBeNull();
    expect(elemento.querySelector('sel-ato-da-publicacao')).not.toBeNull();
    expect(projetarSecao).toHaveBeenCalledWith('identificacao', { uploads: [] });
  });
  it('informa a falta de permissão na unidade ao receber 404', async () => {
    const { tela } = await montar(404);
    expect(tela.nativeElement.textContent).toContain(
      'Você pode conferir este processo importado, mas não publicar nesta unidade.',
    );
  });
  it('mostra a mensagem padrão para 404 de fora do Uni+', async () => {
    const { tela } = await montar(404, true, 'externo.erro');
    expect(tela.nativeElement.textContent).toContain(MENSAGEM_SEM_RESPOSTA);
    expect(tela.nativeElement.textContent).not.toContain('não publicar nesta unidade');
    expect(tela.nativeElement.textContent).not.toContain(problema.title);
  });
  it('mostra a recusa completa ao receber 403', async () => {
    const { tela } = await montar(403);
    expect(tela.nativeElement.textContent).toContain('Detalhe completo');
    expect(tela.nativeElement.textContent).toContain('uniplus.selecao.recusado');
    expect(
      tela.nativeElement.querySelector('a[href="https://exemplo.test/uniplus.selecao.recusado"]'),
    ).not.toBeNull();
  });
  it.each([0, 500])('permite tentar novamente após falha %s', async (status) => {
    const { tela, listarDocumentos } = await montar(status);
    const botao = tela.nativeElement.querySelector('button') as HTMLButtonElement;
    expect(botao.textContent).toContain('Tentar de novo');
    botao.click();
    expect(listarDocumentos).toHaveBeenCalledTimes(2);
  });
  it('não consulta nem mostra publicação sem permissão global', async () => {
    const { tela, listarDocumentos } = await montar(200, false);
    expect(listarDocumentos).not.toHaveBeenCalled();
    expect(tela.nativeElement.textContent.trim()).toBe('');
  });
});

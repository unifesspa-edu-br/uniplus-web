import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { By } from '@angular/platform-browser';
import { BehaviorSubject } from 'rxjs';
import { expect, it, vi } from 'vitest';
import { SituacaoDoProcessoSeletivoCodigo } from '@uniplus/shared-data/selecao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';
import {
  PROCESSO_ID,
  comEtag,
  documentoDaVersao,
  processoNaSituacao,
  montarPagina,
  iniciarPagina,
  responderAndamento,
  rotaDaConfiguracao,
  rotaDoProcesso,
  tick,
} from '../retificacao.testing';

it('atualiza o resumo da página ao alterar e desfazer uma banca', async () => {
  montarPagina([
    {
      provide: ActivatedRoute,
      useValue: { paramMap: new BehaviorSubject(convertToParamMap({ id: PROCESSO_ID })) },
    },
  ]);
  const controller = TestBed.inject(HttpTestingController);
  const tela = iniciarPagina();
  controller
    .expectOne(rotaDoProcesso(PROCESSO_ID))
    .flush(
      processoNaSituacao(
        PROCESSO_ID,
        SituacaoDoProcessoSeletivoCodigo.PUBLICADO,
        'Processo fictício',
      ),
    );
  responderAndamento(controller, PROCESSO_ID, 7);
  controller
    .expectOne(rotaDaConfiguracao(PROCESSO_ID))
    .flush(documentoDaVersao('Processo fictício', 7), comEtag('"v7"'));
  await tick();
  await tela.whenStable();
  const edicao = tela.debugElement.injector.get(RetificacaoEmEdicao);
  const leitura = tela.debugElement.injector.get(LeituraDaVersaoVigente);
  vi.spyOn(leitura, 'andamentoConhecido').mockReturnValue(true);
  vi.spyOn(leitura, 'faseConcluida').mockReturnValue(false);
  const base = edicao.base();
  if (!base) throw new Error('Base ausente');
  const fase = {
    chave: 'fase',
    tipoFaseCodigo: 'HABILITACAO',
    tipoFaseNome: 'Habilitação',
    noMesmoMomentoDaAnterior: false,
    bancasRequeridas: [
      {
        chave: 'banca',
        tipoBancaCodigo: 'DOCUMENTAL',
        tipoBancaNome: 'Documental',
        limiteDeCadastrosPorAvaliador: 20,
      },
    ],
  };
  edicao.abrir({ ...base, documento: { ...base.documento, cronograma: { fases: [fase] } } });
  edicao.aplicar((documento) => ({
    ...documento,
    cronograma: {
      fases: [
        {
          ...fase,
          bancasRequeridas: [{ ...fase.bancasRequeridas[0], limiteDeCadastrosPorAvaliador: 30 }],
        },
      ],
    },
  }));
  tela.detectChanges();
  expect(tela.nativeElement.textContent).toContain(
    'limite de cadastros por avaliador de 20 para 30',
  );
  const bancas = tela.debugElement.query(By.directive(BancasDaRetificacaoComponent))
    .componentInstance as BancasDaRetificacaoComponent;
  const focar = vi.spyOn(bancas, 'focarDiferenca').mockImplementation(() => undefined);
  const botao = tela.nativeElement.querySelector(
    'sel-resumo-das-bancas-alteradas button',
  ) as HTMLButtonElement;
  botao.click();
  expect(focar).toHaveBeenCalledOnce();
  edicao.descartar();
  tela.detectChanges();
  expect(tela.nativeElement.textContent).not.toContain('Bancas e recurso alterados');
  controller.verify();
});

import { TestBed } from '@angular/core/testing';
import { HttpHeaders } from '@angular/common/http';
import { ModalidadesApi } from '@uniplus/shared-data/configuracao';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { ComposicaoDaBancaComponent } from './composicao-da-banca.component';
import { SessaoEDeclaracaoComponent } from './sessao-e-declaracao.component';
import { recusasDoDestino } from './destino-do-campo-da-banca';
import { identidadeDoItem, recusasDosItensDeConferencia } from './recusas-dos-itens-de-conferencia';

const banca = { chave: 'banca', tipoBancaCodigo: 'TIPO' };
const comum = {
  campo: '/etapas/0/bancas/0',
  pagina: null,
  identificadores: [],
  ordem: 0,
  resposta: 0,
  origem: 'publicacao' as const,
  aConferir: false,
  mensagem: 'Confira a informação.',
};
const codigo = (sufixo: string) => `uniplus.selecao.banca.${sufixo}`;

const provedorDeModalidades = {
  provide: ModalidadesApi,
  useValue: { listar: () => of({ ok: true, data: [], status: 200, headers: new HttpHeaders() }) },
};

function montarComposicao() {
  TestBed.configureTestingModule({
    imports: [ComposicaoDaBancaComponent],
    providers: [provedorDeModalidades],
  });
  const tela = TestBed.createComponent(ComposicaoDaBancaComponent);
  tela.componentRef.setInput('idBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  return tela;
}

function montarSessao() {
  TestBed.configureTestingModule({ imports: [SessaoEDeclaracaoComponent] });
  const tela = TestBed.createComponent(SessaoEDeclaracaoComponent);
  tela.componentRef.setInput('identificadorBase', 'banca');
  tela.componentRef.setInput('banca', banca);
  return tela;
}

describe('recusas com código completo', () => {
  it('encaminha a recusa ao tipo da banca', () => {
    const recusa = {
      ...comum,
      campo: comum.campo + '/tipoBancaCodigo',
      codigo: codigo('papel_incompativel_com_etapa_de_conferencia'),
    };
    expect(recusasDoDestino([recusa], 'tipo')).toEqual([recusa]);
  });
  it('mostra a recusa junto à composição', () => {
    const tela = montarComposicao();
    tela.componentRef.setInput('recusas', [
      {
        ...comum,
        campo: comum.campo + '/regraDeDeliberacao/faixaDeIntegrantes',
        codigo: codigo('faixa_de_integrantes_invalida'),
      },
    ]);
    tela.detectChanges();
    expect(
      tela.nativeElement.querySelector('[data-recusa-composicao="composicao"]').textContent,
    ).toContain(comum.mensagem);
  });
  it('mostra a recusa junto à forma da sessão', () => {
    const tela = montarSessao();
    tela.componentRef.setInput('recusas', [
      {
        ...comum,
        campo: comum.campo + '/formaDaSessao',
        codigo: codigo('forma_da_sessao_incoerente'),
      },
    ]);
    tela.detectChanges();
    expect(tela.nativeElement.querySelector('[data-recusa-sessao="forma"]').textContent).toContain(
      comum.mensagem,
    );
  });
  it.each([
    ['modalidade_da_convocacao_desconhecida', '/modalidadesDaConvocacao/0'],
    ['modalidade_da_convocacao_repetida', '/modalidadesDaConvocacao/0'],
    ['competencias_sobrepostas', '/modalidadesDaConvocacao'],
  ])('mostra %s junto às modalidades', (codigoDaRecusa, campo) => {
    const tela = montarComposicao();
    tela.componentRef.setInput('recusas', [
      {
        ...comum,
        campo: '/etapas/0/bancas/0' + campo,
        codigo: codigo(codigoDaRecusa),
      },
    ]);
    tela.detectChanges();
    const elemento = tela.nativeElement as HTMLElement;
    expect(elemento.querySelector('#banca-recusas-modalidades')?.textContent).toContain(
      comum.mensagem,
    );
    expect(
      elemento
        .querySelector('sel-modalidades-da-convocacao fieldset')
        ?.getAttribute('aria-describedby'),
    ).toContain('banca-recusas-modalidades');
  });
  it.each([
    ['modalidade_da_convocacao_desconhecida', ''],
    ['modalidade_da_convocacao_repetida', ''],
    ['modalidade_sem_atendimento', ''],
    ['competencias_sobrepostas', ''],
    ['modalidade_sem_atendimento', '/modalidadesDaConvocacao'],
  ])('encaminha %s pelo campo informado', (codigoDaRecusa, campo) => {
    const tela = montarComposicao();
    tela.componentRef.setInput('recusas', [
      { ...comum, campo: comum.campo + campo, codigo: codigo(codigoDaRecusa) },
    ]);
    tela.detectChanges();
    const texto = tela.nativeElement.querySelector('#banca-recusas-modalidades').textContent;
    if (campo) expect(texto).toContain(comum.mensagem);
    else expect(texto).not.toContain(comum.mensagem);
  });
  it('associa a recusa ao item enviado', () => {
    const documento = {
      etapas: [{ chave: 'etapa', bancas: [{ ...banca, itensDeConferencia: [{ chave: 'item' }] }] }],
    };
    const recusa = {
      ...comum,
      campo: '/etapas/0/bancas/0/itensDeConferencia/0/condicoes/0',
      codigo: 'uniplus.selecao.processo_seletivo.dado_conhecido_em_fase_posterior',
    };
    const resultado = recusasDosItensDeConferencia([recusa], documento, 'Confira');
    expect(resultado.get(identidadeDoItem('banca', 'item'))?.[0].mensagem).toBe(comum.mensagem);
  });
});

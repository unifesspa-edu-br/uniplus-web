import { TestBed } from '@angular/core/testing';
import { describe, expect, it, onTestFinished, vi } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import type { BancaDeclarada } from '../../wizard/modelos/banca.models';
import { ListaDeBancasComponent } from '../../wizard/shared/bancas/lista-de-bancas.component';
import { incluirBanca, removerBanca } from '../../wizard/documento/edicoes/bancas.edicao';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { alterarRecurso } from './recurso-da-retificacao';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        noMesmoMomentoDaAnterior: false,
        bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', desconhecido: 'preservar' }],
        regraRecurso: { prazoValor: 2, desconhecido: 'preservar' },
      },
    ],
  },
} as unknown as DocumentoDaConfiguracao;

function incluirBancaNaEdicao(edicao: RetificacaoEmEdicao, bancas: readonly BancaDeclarada[]) {
  const reservas = edicao.reservas();
  if (reservas)
    edicao.aplicar((atual) =>
      incluirBanca(atual, { tipo: 'fase', chave: 'fase' }, bancas[0].tipoBancaId, {
        ...reservas,
        chaveSolicitada: bancas[0].identificadorLocal,
      }),
    );
}

function configurarLista(tela: ReturnType<typeof TestBed.createComponent<ListaDeBancasComponent>>) {
  tela.componentRef.setInput('idBase', 'bancas');
  tela.componentRef.setInput('tipos', [{ id: 'TIPO', rotulo: 'Tipo' }]);
  tela.componentRef.setInput('bancas', []);
  tela.componentRef.setInput('chavesReservadas', new Set(['banca']));
}

function montarLista() {
  TestBed.configureTestingModule({ providers: [RetificacaoEmEdicao] });
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'um', documento });
  edicao.aplicar((atual) => removerBanca(atual, { tipo: 'fase', chave: 'fase' }, 'banca'));
  const tela = TestBed.createComponent(ListaDeBancasComponent);
  configurarLista(tela);
  tela.componentInstance.bancasChange.subscribe((bancas: readonly BancaDeclarada[]) => {
    incluirBancaNaEdicao(edicao, bancas);
    tela.componentRef.setInput('bancas', bancas);
  });
  tela.detectChanges();
  document.body.appendChild(tela.nativeElement);
  return { tela, edicao };
}

describe('Bancas e recurso da retificação', () => {
  it('reserva a chave retirada e leva o foco à banca nova', () => {
    vi.useFakeTimers();
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const { tela, edicao } = montarLista();
    const raiz = tela.nativeElement as HTMLElement;
    const seletor = raiz.querySelector('select');
    if (!seletor) throw new Error('Seletor ausente');
    seletor.value = 'TIPO';
    seletor.dispatchEvent(new Event('change'));
    raiz.querySelector('button')?.click();
    tela.detectChanges();
    vi.runAllTimers();
    const banca = edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0];
    expect(banca?.chave).toBe('banca_2');
    expect(document.activeElement?.id).toBe('bancas-banca_2');
    expect(raiz.querySelector('label')?.getAttribute('for')).toBe('bancas-tipo');
    raiz.remove();
  });

  it('muda o prazo sem substituir os demais campos do recurso', () => {
    const recurso = documento.cronograma?.fases?.[0].regraRecurso;
    if (!recurso) throw new Error('Recurso ausente');
    expect(alterarRecurso(recurso, { campo: 'prazoValor', valor: '3' })).toEqual({
      ...recurso,
      prazoValor: 3,
    });
  });
});

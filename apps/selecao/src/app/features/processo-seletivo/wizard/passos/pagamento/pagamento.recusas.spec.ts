import { HttpTestingController } from '@angular/common/http/testing';
import { FundamentoIsencao } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ProcessoSeletivoStore } from '../../processo-seletivo.store';
import { recusaComReferencia } from '../../shared/gravacao/recusa-do-servidor.testing';
import { PagamentoPassoComponent } from './pagamento.component';

import { ROTA_TAXA, montarPagamento } from './pagamento.testing';

const pagamentoComTaxa = {
  cobra: true,
  valor: '10',
  fundamentos: [FundamentoIsencao.CADASTRO_UNICO],
};
const causasDaRecusa = [
  { code: 'a', field: 'cobra', message: 'Primeira causa.' },
  { code: 'duplicada', field: 'cobra', message: 'Primeira causa.' },
  { code: 'b', field: 'cobra', message: 'Outra causa.' },
  { code: 'c', field: 'valor', message: 'Segunda causa.' },
  { code: 'd', message: 'Causa geral.' },
  { code: 'outro', message: 'Causa geral.' },
  { code: 'e', field: 'desconhecido', message: 'Campo desconhecido.' },
];
const causasPorStatus = [
  { code: 'x', field: 'cobra', message: 'Causa do campo.' },
  { code: 'y', message: 'Causa geral.' },
];
const recusaPorStatus = [
  { status: 409, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  { status: 422, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  { status: 500, causas: false, mensagens: ['Título exclusivo.'], campo: undefined },
  { status: 409, causas: true, mensagens: ['Causa geral.'], campo: ['Causa do campo.'] },
  { status: 422, causas: true, mensagens: ['Causa geral.'], campo: ['Causa do campo.'] },
  { status: 500, causas: true, mensagens: ['Título exclusivo.'], campo: undefined },
];

describe('PagamentoPassoComponent', () => {
  let componente: PagamentoPassoComponent;
  let store: ProcessoSeletivoStore;
  let controller: HttpTestingController;
  let host: HTMLElement;
  let detectar: () => void;

  beforeEach(async () => {
    ({ componente, store, controller, host, detectar } = await montarPagamento());
  });

  afterEach(() => controller.verify());

  it('limpa recusas dos campos esvaziados ao mudar para gratuidade', () => {
    componente.recusas.set(
      new Map([
        ['valor', ['Valor']],
        ['fundamentos', ['Fundamentos']],
      ]),
    );
    componente.form.controls.cobra.setValue(false);
    expect(componente.recusas().size).toBe(0);
  });

  it('descarta recusas ao trocar de processo e no reenvio', async () => {
    store.patchObjectSection('pagamento', { cobra: false });
    componente.recusas.set(new Map([['cobra', ['Recusa']]]));
    store.geracao.update((valor) => valor + 1);
    detectar();
    expect(componente.recusas().size).toBe(0);
    componente.recusas.set(new Map([['cobra', ['Recusa']]]));
    const promessa = componente.persistir();
    expect(componente.recusas().size).toBe(0);
    controller.expectOne(ROTA_TAXA).flush(null, { status: 204, statusText: 'No Content' });
    await promessa;
  });

  it.each(recusaPorStatus)(
    'mostra a recusa $status (com causas: $causas) conforme o status',
    async ({ status, causas, mensagens, campo }) => {
      store.patchObjectSection('pagamento', { cobra: false });
      const promessa = componente.persistir();
      const recusa = recusaComReferencia(status, 'Título exclusivo.');
      const errors = causas ? causasPorStatus : undefined;
      controller.expectOne(ROTA_TAXA).flush({ ...recusa.corpo, errors }, recusa.opcoes);
      const resultado = await promessa;
      expect(resultado.messages).toEqual(mensagens);
      expect(componente.recusas().get('cobra')).toEqual(campo);
      expect(componente.recusas().size).toBe(campo ? 1 : 0);
    },
  );

  it('distribui todas as causas da recusa entre campos e resumo', async () => {
    store.patchObjectSection('pagamento', pagamentoComTaxa);
    detectar();
    const promessa = componente.persistir();
    const recusa = recusaComReferencia(422, 'Título');
    const requisicao = controller.expectOne(ROTA_TAXA);
    requisicao.flush({ ...recusa.corpo, errors: causasDaRecusa }, recusa.opcoes);
    const resultado = await promessa;
    detectar();
    expect(componente.recusas().get('cobra')).toEqual(['Primeira causa.', 'Outra causa.']);
    expect(host.querySelector('#recusa-cobra')?.textContent).toContain('Outra causa.');
    expect(host.querySelector('#recusa-valor')?.textContent).toContain('Segunda causa.');
    expect(resultado.messages).toEqual(['Causa geral.', 'Campo desconhecido.']);
  });
});

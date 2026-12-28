import { TestBed } from '@angular/core/testing';
import type { ConfirmacaoDoEmailDto } from '@uniplus/shared-data/selecao';
import { ConfirmacaoDoEmailComponent } from './confirmacao-do-email.component';

export const resposta: ConfirmacaoDoEmailDto = {
  dadoCodigo: 'EMAIL_GOOGLE_BANCA',
  pedidoDeConfirmacao: { codigo: 'OPCIONAL', rotulo: 'Opcional' },
  situacao: { codigo: 'AGUARDANDO_CONFIRMACAO', rotulo: 'Aguardando confirmação' },
  ultimoPedido: {
    endereco: 'teste@example.com',
    confirmado: false,
    venceEm: '',
    segundosParaVencer: 30,
    tentativasRestantes: 5,
  },
  enderecoSugerido: null,
  novoCodigoAPartirDe: null,
  segundosParaNovoCodigo: 0,
  alteravelAte: '',
};

export function montar() {
  const fixture = TestBed.createComponent(ConfirmacaoDoEmailComponent);
  fixture.componentRef.setInput('id', 'email');
  fixture.componentRef.setInput('resposta', resposta);
  fixture.detectChanges();
  return fixture;
}

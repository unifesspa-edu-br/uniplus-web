import { TestBed } from '@angular/core/testing';
import { ConsequenciaDoDescumprimentoCodigo } from '@uniplus/shared-data/selecao';
import { describe, expect, it } from 'vitest';

import { ConsequenciaENormasComponent } from './consequencia-e-normas.component';

const SEM_EFEITO = ConsequenciaDoDescumprimentoCodigo.SEM_EFEITO_NO_RESULTADO;
const OPCOES = [
  { valor: '', rotulo: 'Selecione' },
  { valor: SEM_EFEITO, rotulo: 'Sem efeito no resultado', descricao: 'Explica a opção.' },
];
const RECUSA = { codigo: 'CONSEQUENCIA', mensagem: 'Corrija a consequência.', pagina: null };

function montar(entradas: Record<string, unknown>) {
  const fixture = TestBed.createComponent(ConsequenciaENormasComponent);
  fixture.componentRef.setInput('idDaConsequencia', 'consequencia');
  fixture.componentRef.setInput('idDasNormas', 'normas');
  fixture.componentRef.setInput('bases', []);
  fixture.componentRef.setInput('opcoes', OPCOES);
  Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('select');
}

describe('ConsequenciaENormasComponent: ids que descrevem a consequência', () => {
  it('não cita nada sem orientação, sem ajuda da opção e sem recusa', () => {
    const campo = montar({ consequencia: '' });
    expect(campo?.getAttribute('aria-describedby')).toBeNull();
  });

  it('cita só a orientação quando o documento é opcional e a opção escolhida não tem ajuda', () => {
    const campo = montar({ consequencia: '', ajudaDocumento: true });
    expect(campo?.getAttribute('aria-describedby')).toBe('consequencia-orientacao');
  });

  it('cita só a ajuda da opção escolhida', () => {
    const campo = montar({ consequencia: SEM_EFEITO });
    expect(campo?.getAttribute('aria-describedby')).toBe('consequencia-ajuda');
  });

  it('cita só as recusas da consequência', () => {
    const campo = montar({ consequencia: '', recusasDaConsequencia: [RECUSA] });
    expect(campo?.getAttribute('aria-describedby')).toBe('consequencia-recusas');
  });

  it('cita a orientação, a ajuda e as recusas, nessa ordem', () => {
    const campo = montar({
      consequencia: SEM_EFEITO,
      ajudaDocumento: true,
      recusasDaConsequencia: [RECUSA],
    });
    expect(campo?.getAttribute('aria-describedby')).toBe(
      'consequencia-orientacao consequencia-ajuda consequencia-recusas',
    );
  });
});

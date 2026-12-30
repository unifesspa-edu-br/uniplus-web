import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { item } from './publicar-documento.component.testing';
import { ConfirmacaoDePublicacaoAntecipadaComponent } from './confirmacao-de-publicacao-antecipada.component';
import {
  criarConfirmacaoDeTeste,
  inicio,
} from './confirmacao-de-publicacao-antecipada.component.testing';

describe('Aviso na confirmação da publicação', () => {
  it('anuncia o aviso recebido antes de liberar a publicação', async () => {
    const { produto, consultar, resposta, abrir } = criarConfirmacaoDeTeste();
    const leitura = new Subject<ReturnType<typeof resposta>>();
    consultar.mockReturnValue(leitura);
    const fixture = abrir();
    const botao = fixture.nativeElement.querySelector('[data-testid="confirm-dialog-confirm"]');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(fixture.nativeElement.querySelector('#pub-aviso-antes-de-publicar')).toBeNull();
    leitura.next(
      resposta(inicio, item({ ...produto, avisoAntesDePublicar: 'Confira o resultado.' })),
    );
    await fixture.whenStable();
    fixture.detectChanges();
    const aviso = fixture.nativeElement.querySelector('#pub-aviso-antes-de-publicar');
    expect(aviso.querySelector('[role="alert"]').textContent).toContain('Confira o resultado.');
    expect(botao.getAttribute('aria-disabled')).not.toBe('true');
  });

  it('descreve o aviso presente na abertura sem anunciá-lo novamente', () => {
    const { produto, consultar } = criarConfirmacaoDeTeste();
    const fixture = TestBed.createComponent(ConfirmacaoDePublicacaoAntecipadaComponent);
    fixture.componentRef.setInput('processoId', 'processo');
    fixture.componentRef.setInput('modo', {
      tipo: 'previsto',
      faseId: 'fase',
      item: item({ ...produto, avisoAntesDePublicar: 'Confira o resultado.' }),
      politica: null,
      corrigido: null,
    });
    fixture.componentRef.setInput('semResposta', true);
    fixture.componentRef.setInput('aberto', true);
    fixture.detectChanges();
    const dialogo = fixture.nativeElement.querySelector('dialog');
    const aviso = fixture.nativeElement.querySelector('#pub-aviso-antes-de-publicar');
    expect(dialogo.getAttribute('aria-describedby')).toContain('pub-aviso-antes-de-publicar');
    expect(aviso.textContent).toContain('Confira o resultado.');
    expect(aviso.querySelector('[role="alert"]')).toBeNull();
    expect(consultar).not.toHaveBeenCalled();
  });
});

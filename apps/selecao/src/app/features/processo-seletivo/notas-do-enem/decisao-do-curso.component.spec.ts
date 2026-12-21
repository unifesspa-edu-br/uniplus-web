import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DecisaoDoCursoComponent } from './decisao-do-curso.component';
import { explicarRecusa } from './recusas-do-enem';
import { DecisaoDoConflito } from './decisao-do-conflito';
import { umConflito, umCurso } from './conflito-do-retorno.testing';

const registrar = vi.fn();
function montar(curso = umCurso(), podeResolver = true, editavel = true) {
  const fixture = TestBed.createComponent(DecisaoDoCursoComponent);
  fixture.componentRef.setInput('curso', curso);
  fixture.componentRef.setInput(
    'conflito',
    umConflito({ situacao: { vigente: true, pendente: true, editavel } }),
  );
  fixture.componentRef.setInput('escopo', {
    processoId: 'processo',
    etapaId: 'etapa',
    edicao: '2025',
  });
  fixture.componentRef.setInput('prefixoDoId', 'teste');
  fixture.componentRef.setInput('podeResolver', podeResolver);
  fixture.detectChanges();
  return fixture;
}
beforeEach(() => {
  registrar.mockReset().mockResolvedValue({ estado: 'ignorada' });
  TestBed.overrideComponent(DecisaoDoCursoComponent, {
    set: { providers: [{ provide: DecisaoDoConflito, useValue: { registrar } }] },
  });
});
describe('decisão do curso', () => {
  it('mostra o curso, motivo e indicação', () => {
    const texto = montar().nativeElement.textContent;
    expect(texto).toContain('1ª opção — Curso de Teste');
    expect(texto).toContain('Só uma linha tem nota neste curso.');
    expect(texto).toContain('Linha indicada pelo sistema: 12.');
  });
  it('não oferece formulário sem linhas escolhíveis', () => {
    const raiz = montar(umCurso({ valoresDasLinhas: [] })).nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Não há o que decidir aqui.');
    expect(raiz.querySelector('textarea')).toBeNull();
  });
  it('respeita a capacidade e o período', () => {
    expect(montar(umCurso(), false).nativeElement.querySelector('textarea')).toBeNull();
    const fechado = montar(umCurso(), true, false).nativeElement as HTMLElement;
    expect(fechado.querySelector('textarea')).toBeNull();
    expect(fechado.textContent).toContain('O período da fase da banca está fechado');
  });
  it.each(['', '   ', 'a'.repeat(501)])('exige justificativa válida', (valor) => {
    const fixture = montar();
    const campo = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    expect(registrar).not.toHaveBeenCalled();
    expect(campo.getAttribute('aria-invalid')).toBe('true');
  });
  it('envia a justificativa aparada e associa o aviso ao botão', async () => {
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const campo = raiz.querySelector('textarea') as HTMLTextAreaElement;
    campo.value = ' motivo ';
    campo.dispatchEvent(new Event('input'));
    const botao = raiz.querySelector('button') as HTMLButtonElement;
    expect(botao.getAttribute('aria-describedby')).toBe('teste-aviso');
    expect(
      (raiz.querySelector('#teste-aviso') as HTMLElement).compareDocumentPosition(botao) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    botao.click();
    await fixture.whenStable();
    expect(registrar).toHaveBeenCalledWith(
      expect.objectContaining({ numeroDaLinha: 12, justificativa: 'motivo' }),
    );
  });
  it('restaura a pré-marcação ao trocar o curso', () => {
    const fixture = montar();
    fixture.componentRef.setInput('curso', umCurso({ linhaIndicada: null }));
    fixture.detectChanges();
    expect(
      (fixture.nativeElement.querySelector('input[type=radio]') as HTMLInputElement).checked,
    ).toBe(false);
  });
});

const vigente = {
  id: '1',
  numeroDaLinha: 12,
  decididoPorNome: 'Pessoa Exemplo',
  decididoEm: '2027-01-01T12:00:00',
};
function preencher(raiz: HTMLElement, valor = 'motivo'): void {
  const campo = raiz.querySelector('textarea') as HTMLTextAreaElement;
  campo.value = valor;
  campo.dispatchEvent(new Event('input', { bubbles: true }));
}
function confirmar(raiz: HTMLElement): void {
  (raiz.querySelector('button') as HTMLButtonElement).click();
}
describe('regras da decisão', () => {
  it('apresenta a decisão vigente e o texto do botão', () => {
    const raiz = montar(umCurso({ decisaoVigente: vigente })).nativeElement as HTMLElement;
    expect(raiz.textContent).toContain('Decisão vigente: linha 12, por');
    expect(raiz.textContent).toContain('Pessoa Exemplo');
    expect(raiz.textContent).toContain('01/01/2027');
    expect(raiz.querySelector('button')?.textContent).toContain('Trocar a decisão para a linha 12');
    const semAutor = montar(umCurso({ decisaoVigente: { ...vigente, decididoPorNome: null } }))
      .nativeElement as HTMLElement;
    expect(semAutor.textContent).toContain('autor não informado');
    expect(montar().nativeElement.querySelector('button').textContent).toContain(
      'Confirmar a linha 12',
    );
  });
  it('pré-marca a vigente antes da indicada e mantém a escolha ao atualizar o curso', () => {
    const curso = umCurso({
      decisaoVigente: { ...vigente, numeroDaLinha: 13 },
      valoresDasLinhas: [
        { numeroDaLinha: 12, valorNaPrecisao: 1, eliminada: false },
        { numeroDaLinha: 13, valorNaPrecisao: 2, eliminada: false },
      ],
    });
    const fixture = montar(curso);
    const radios = fixture.nativeElement.querySelectorAll(
      'input[type=radio]',
    ) as NodeListOf<HTMLInputElement>;
    expect(radios[1].checked).toBe(true);
    radios[0].click();
    fixture.componentRef.setInput('curso', { ...curso });
    fixture.detectChanges();
    expect(radios[0].checked).toBe(true);
    expect(
      (montar().nativeElement.querySelector('input[type=radio]') as HTMLInputElement).checked,
    ).toBe(true);
  });
  it('exige escolha quando não há pré-marcação', async () => {
    const fixture = montar(umCurso({ linhaIndicada: null }));
    const raiz = fixture.nativeElement as HTMLElement;
    document.body.append(raiz);
    expect(raiz.querySelector('button')?.textContent).toContain('Confirmar a decisão');
    confirmar(raiz);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(raiz.textContent).toContain('Escolha a linha que vale para este curso.');
    expect(document.activeElement?.matches('input[type=radio]')).toBe(true);
    expect(registrar).not.toHaveBeenCalled();
    raiz.remove();
  });
  it('envia escopo e alvo completos com justificativa aparada', async () => {
    const fixture = montar();
    preencher(fixture.nativeElement, '  motivo  ');
    confirmar(fixture.nativeElement);
    await fixture.whenStable();
    expect(registrar).toHaveBeenCalledWith({
      escopo: { processoId: 'processo', etapaId: 'etapa', edicao: '2025' },
      alvo: { ocorrenciaId: umConflito().ocorrenciaId, ofertaCursoId: umCurso().oferta.id },
      numeroDaLinha: 12,
      justificativa: 'motivo',
      aoAceitar: expect.any(Function),
    });
  });
  it('impede novo envio enquanto o registro está pendente', async () => {
    let resolver!: (valor: { estado: 'ignorada' }) => void;
    registrar.mockReturnValue(
      new Promise((resolve) => {
        resolver = resolve;
      }),
    );
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    preencher(raiz);
    confirmar(raiz);
    fixture.detectChanges();
    const botao = raiz.querySelector('button') as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
    expect(botao.getAttribute('aria-busy')).toBe('true');
    confirmar(raiz);
    expect(registrar).toHaveBeenCalledTimes(1);
    resolver({ estado: 'ignorada' });
    await fixture.whenStable();
  });
  it('mantém a tela quando o registro é ignorado', async () => {
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    preencher(raiz);
    fixture.detectChanges();
    const antes = raiz.innerHTML;
    confirmar(raiz);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(raiz.innerHTML).toBe(antes);
  });
  it('mantém a justificativa fora dos atributos e armazenamentos', async () => {
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    const texto = 'justificativa fictícia privada';
    preencher(raiz, texto);
    confirmar(raiz);
    await fixture.whenStable();
    expect(
      [...raiz.querySelectorAll('[href], [id]')].every(
        (el) => !el.getAttribute('href')?.includes(texto) && !el.id.includes(texto),
      ),
    ).toBe(true);
    expect(JSON.stringify(localStorage)).not.toContain(texto);
    expect(JSON.stringify(sessionStorage)).not.toContain(texto);
  });
  it('ordena escolha, justificativa e botão para navegação', () => {
    const raiz = montar().nativeElement as HTMLElement;
    const focaveis = [...raiz.querySelectorAll('input, textarea, button')];
    expect(focaveis.map((el) => el.tagName)).toEqual(['INPUT', 'TEXTAREA', 'BUTTON']);
  });
});

describe('resultado do registro', () => {
  it('anuncia a decisão registrada, limpa a justificativa e foca a decisão vigente', async () => {
    registrar.mockImplementation(async (pedido) => {
      pedido.aoAceitar(12);
      return { estado: 'registrada' };
    });
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    document.body.append(raiz);
    preencher(raiz);
    fixture.detectChanges();
    confirmar(raiz);
    fixture.componentRef.setInput('curso', umCurso({ decisaoVigente: vigente }));
    fixture.componentRef.setInput('conflito', umConflito());
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(raiz.querySelector('[role=status]')?.textContent).toContain(
      'Decisão registrada: linha 12.',
    );
    expect((raiz.querySelector('textarea') as HTMLTextAreaElement).value).toBe('');
    expect(document.activeElement).toBe(raiz.querySelector('#teste-decisao-vigente'));
    raiz.remove();
  });
  it('mostra e foca a recusa e a remove ao editar a justificativa', async () => {
    const recusa = explicarRecusa(
      {
        type: 'https://api.exemplo.test/erros/uniplus.selecao.notas_do_enem.escolha_repetida',
        title: '',
        status: 422,
        code: 'uniplus.selecao.notas_do_enem.escolha_repetida',
        traceId: '',
      },
      'decisao',
    );
    registrar.mockResolvedValue({ estado: 'recusada', recusa });
    const fixture = montar();
    const raiz = fixture.nativeElement as HTMLElement;
    document.body.append(raiz);
    preencher(raiz);
    confirmar(raiz);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(raiz.querySelector('sel-alerta-de-recusa')?.textContent).toContain(recusa.orientacao);
    expect(raiz.textContent).toContain('Detalhes do erro');
    expect(raiz.querySelector('sel-alerta-de-recusa')?.contains(document.activeElement)).toBe(true);
    preencher(raiz, 'outro motivo');
    fixture.detectChanges();
    expect(raiz.querySelector('sel-alerta-de-recusa')).toBeNull();
    raiz.remove();
  });
});

it('remove a recusa ao mudar a linha escolhida', async () => {
  const recusa = explicarRecusa(
    {
      type: '',
      title: '',
      status: 422,
      code: 'uniplus.selecao.notas_do_enem.escolha_repetida',
      traceId: '',
    },
    'decisao',
  );
  registrar.mockResolvedValue({ estado: 'recusada', recusa });
  const fixture = montar(
    umCurso({
      valoresDasLinhas: [
        { numeroDaLinha: 12, valorNaPrecisao: 1, eliminada: false },
        { numeroDaLinha: 13, valorNaPrecisao: 2, eliminada: false },
      ],
    }),
  );
  const raiz = fixture.nativeElement as HTMLElement;
  preencher(raiz);
  confirmar(raiz);
  await fixture.whenStable();
  fixture.detectChanges();
  expect(raiz.querySelector('sel-alerta-de-recusa')).not.toBeNull();
  (raiz.querySelectorAll('input[type=radio]')[1] as HTMLInputElement).click();
  fixture.detectChanges();
  expect(raiz.querySelector('sel-alerta-de-recusa')).toBeNull();
});

it('aceita justificativa de 500 caracteres com linha indicada pré-marcada', async () => {
  const fixture = montar();
  preencher(fixture.nativeElement, 'a'.repeat(500));
  confirmar(fixture.nativeElement);
  await fixture.whenStable();
  expect(registrar).toHaveBeenCalledWith(
    expect.objectContaining({ numeroDaLinha: 12, justificativa: 'a'.repeat(500) }),
  );
});

it('preserva edição feita enquanto o registro está pendente', async () => {
  let resolver!: (resultado: { estado: 'registrada'; decisao: typeof vigente }) => void;
  registrar.mockReturnValue(
    new Promise((resolve) => {
      resolver = resolve;
    }),
  );
  const fixture = montar();
  const raiz = fixture.nativeElement as HTMLElement;
  preencher(raiz, 'primeira');
  confirmar(raiz);
  preencher(raiz, 'segunda');
  resolver({ estado: 'registrada', decisao: vigente });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(raiz.querySelector('textarea')?.value).toBe('segunda');
});

it('não anuncia registro quando o conflito mudou durante o pedido', async () => {
  let resolver!: (resultado: { estado: 'registrada'; decisao: typeof vigente }) => void;
  registrar.mockReturnValue(
    new Promise((resolve) => {
      resolver = resolve;
    }),
  );
  const fixture = montar();
  const raiz = fixture.nativeElement as HTMLElement;
  preencher(raiz);
  confirmar(raiz);
  fixture.componentRef.setInput('conflito', umConflito({ ocorrenciaId: 'outro' }));
  fixture.detectChanges();
  resolver({ estado: 'registrada', decisao: vigente });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(raiz.textContent).not.toContain('Decisão registrada');
});

it('não anuncia registro quando o curso mudou durante o pedido', async () => {
  let resolver!: (resultado: { estado: 'registrada'; decisao: typeof vigente }) => void;
  registrar.mockReturnValue(
    new Promise((resolve) => {
      resolver = resolve;
    }),
  );
  const fixture = montar();
  const raiz = fixture.nativeElement as HTMLElement;
  preencher(raiz);
  confirmar(raiz);
  fixture.componentRef.setInput('curso', umCurso({ oferta: { ...umCurso().oferta, id: 'outro' } }));
  fixture.detectChanges();
  resolver({ estado: 'registrada', decisao: vigente });
  await fixture.whenStable();
  fixture.detectChanges();
  expect(raiz.textContent).not.toContain('Decisão registrada');
});

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { DecisaoComponent } from './decisao.component';

const URL = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/j/decisao';
const julgamento = {
  decididoPorUmaPessoa: false,
  situacao: { codigo: 'PRONTO_PARA_JULGAR' },
  proposta: { id: 'a' },
  minhaParticipacao: { conduz: true },
  votacao: { placar: { sentido: { codigo: 'DESFAVORAVEL' } } },
  motivosAceitos: [
    { id: 'm', nome: 'Motivo desfavorável', sentido: { codigo: 'DESFAVORAVEL' } },
    { id: 'f', nome: 'Motivo favorável', sentido: { codigo: 'FAVORAVEL' } },
  ],
};

describe('DecisaoComponent', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      imports: [DecisaoComponent],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
      ],
    }),
  );
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  function preparar() {
    const tela = TestBed.createComponent(DecisaoComponent);
    tela.componentRef.setInput('julgamento', julgamento);
    tela.componentRef.setInput('local', { processoId: 'p', faseId: 'f', bancaId: 'b' });
    tela.componentRef.setInput('julgamentoId', 'j');
    tela.detectChanges();
    return tela;
  }

  it('associa as recusas aos três campos e as retira ao alterar cada campo', async () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const motivo = host.querySelector('select') as HTMLSelectElement;
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    const item = host.querySelector('input') as HTMLInputElement;
    motivo.value = 'm';
    motivo.dispatchEvent(new Event('change'));
    texto.value = 'Justificativa fictícia';
    texto.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
    TestBed.inject(HttpTestingController)
      .expectOne(URL)
      .flush(
        {
          status: 422,
          title: 'Recusa',
          code: 'uniplus.selecao.recurso.justificativa_invalida',
          errors: ['motivoId', 'justificativa', 'itensDoEdital'].map((field) => ({
            field,
            code: 'invalido',
            message: `Recusa ${field}`,
          })),
        },
        {
          status: 422,
          statusText: 'Recusa',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
    await new Promise((resolve) => setTimeout(resolve));
    tela.detectChanges();
    for (const campo of [motivo, texto, item])
      expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(host.querySelector('#recusa-motivo-decisao')?.textContent).toContain('Recusa motivoId');
    expect(host.querySelector('#recusa-justificativa-decisao')?.textContent).toContain(
      'Recusa justificativa',
    );
    expect(host.querySelector('#recusa-item-decisao')?.textContent).toContain(
      'Recusa itensDoEdital',
    );
    motivo.dispatchEvent(new Event('change'));
    texto.dispatchEvent(new Event('input'));
    item.value = '3.1';
    item.dispatchEvent(new Event('input'));
    tela.detectChanges();
    for (const campo of [motivo, texto, item])
      expect(campo.getAttribute('aria-invalid')).toBeNull();
  });

  it('mostra só motivos do sentido apurado e exige justificativa antes da confirmação', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Motivo desfavorável');
    expect(host.textContent).not.toContain('Motivo favorável');
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    expect(host.textContent).toContain('Informe uma justificativa');
    expect(host.querySelector('dialog')?.open).not.toBe(true);
  });

  it('recusa o item digitado sem acrescentar, preserva o texto e foca o campo', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    document.body.appendChild(host);
    const motivo = host.querySelector('select') as HTMLSelectElement;
    motivo.value = 'm';
    motivo.dispatchEvent(new Event('change'));
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = 'Justificativa';
    texto.dispatchEvent(new Event('input'));
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    item.value = ' 3.1 ';
    item.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    expect(item.value).toBe(' 3.1 ');
    expect(document.activeElement).toBe(item);
    expect(item.getAttribute('aria-invalid')).toBe('true');
    expect(item.getAttribute('aria-describedby')).toContain('erro-item-decisao');
    expect(host.querySelector('#erro-item-decisao')?.textContent).toContain(
      'Acrescente o item digitado ou apague o campo.',
    );
    expect(host.querySelector('dialog')?.open).not.toBe(true);
    TestBed.inject(HttpTestingController).expectNone(URL);
    item.value = '   ';
    item.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    expect(item.getAttribute('aria-invalid')).toBeNull();
    expect(host.querySelector('dialog')?.open).toBe(true);
    host.remove();
  });

  it.each(['   ', 'a'.repeat(2001)])('recusa justificativa vazia ou longa demais', (valor) => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const select = host.querySelector('select') as HTMLSelectElement;
    select.value = 'm';
    select.dispatchEvent(new Event('change'));
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = valor;
    texto.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    expect(host.textContent).toContain('Informe uma justificativa');
    TestBed.inject(HttpTestingController).expectNone(URL);
  });

  it('aceita até 2000 caracteres depois de retirar os espaços das pontas', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const motivo = host.querySelector('select') as HTMLSelectElement;
    motivo.value = 'm';
    motivo.dispatchEvent(new Event('change'));
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = ` ${'a'.repeat(2000)} `;
    texto.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
    tela.detectChanges();
    expect(host.querySelector('#contagem-decisao')?.textContent).toContain('2000 / 2000');
    expect(host.querySelector('dialog')?.open).toBe(true);
  });

  it('acrescenta e retira itens sem repetir e conserva o texto ao reler a proposta', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    item.value = '3.1';
    item.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
    tela.detectChanges();
    item.value = '3.1';
    item.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
    tela.detectChanges();
    expect(host.textContent).toContain('«3.1» já está na lista. Apague a repetição.');
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = 'Justificativa';
    texto.dispatchEvent(new Event('input'));
    tela.componentRef.setInput('julgamento', { ...julgamento });
    tela.detectChanges();
    expect(texto.value).toBe('Justificativa');
    host.querySelector<HTMLButtonElement>('.btn--tertiary')?.click();
    tela.detectChanges();
    expect(host.querySelector('li')).toBeNull();
  });

  it('mantém a justificativa e os itens quando a proposta muda e a decisão termina', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const texto = host.querySelector('textarea') as HTMLTextAreaElement;
    texto.value = 'Justificativa digitada';
    texto.dispatchEvent(new Event('input'));
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    item.value = 'Item digitado';
    item.dispatchEvent(new Event('input'));
    tela.componentRef.setInput('julgamento', {
      ...julgamento,
      proposta: { id: 'outra' },
      situacao: { codigo: 'DECIDIDO' },
    });
    tela.detectChanges();
    expect(host.querySelector('textarea')?.value).toBe('Justificativa digitada');
    expect(host.querySelector<HTMLInputElement>('#item-decisao')?.value).toBe('Item digitado');
    expect(host.textContent).toContain('O texto abaixo foi escrito para a proposta anterior');
    expect(host.textContent).toContain('A decisão não está mais disponível.');
  });

  it('recusa repetição com caixa ou acento diferente e preserva o texto', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    const acrescentar = host.querySelector<HTMLButtonElement>('.btn--secondary');
    item.value = 'Seção A';
    item.dispatchEvent(new Event('input'));
    acrescentar?.click();
    item.value = ' SECAO a ';
    item.dispatchEvent(new Event('input'));
    acrescentar?.click();
    tela.detectChanges();
    expect(item.value).toBe(' SECAO a ');
    expect(host.querySelectorAll('li')).toHaveLength(1);
    expect(host.querySelector('#erro-item-decisao')?.textContent).toContain(
      '«SECAO a» já está na lista. Apague a repetição.',
    );
  });

  it('recusa item longo demais e preserva o texto para correção', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    item.value = ' aaaaaaaaaaaaaaaaaaaaa ';
    item.dispatchEvent(new Event('input'));
    host.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
    tela.detectChanges();
    expect(item.value).toBe(' aaaaaaaaaaaaaaaaaaaaa ');
    expect(host.querySelectorAll('li')).toHaveLength(0);
    expect(host.querySelector('#erro-item-decisao')?.textContent).toContain(
      '«aaaaaaaaaaaaaaaaaaaaa» tem 21 caracteres. Encurte para até 20.',
    );
  });

  it('limita a lista a 20 itens e devolve o foco ao retirar um item', () => {
    const tela = preparar();
    const host = tela.nativeElement as HTMLElement;
    document.body.appendChild(host);
    const item = host.querySelector('#item-decisao') as HTMLInputElement;
    for (let numero = 1; numero <= 21; numero++) {
      item.value = `${numero}`;
      item.dispatchEvent(new Event('input'));
      host.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
      tela.detectChanges();
    }
    expect(host.querySelectorAll('li')).toHaveLength(20);
    expect(host.textContent).toContain('Informe no máximo 20 itens.');
    host.querySelector<HTMLButtonElement>('.btn--tertiary')?.click();
    expect(document.activeElement).toBe(item);
    host.remove();
  });

  it.each([
    { ...julgamento, decididoPorUmaPessoa: true },
    { ...julgamento, minhaParticipacao: { conduz: false } },
    { ...julgamento, votacao: { placar: null } },
    { ...julgamento, situacao: { codigo: 'DECIDIDO' } },
  ])('não oferece decisão sem votação apurada e condução autorizada', (resposta) => {
    const tela = preparar();
    tela.componentRef.setInput('julgamento', resposta);
    tela.detectChanges();
    expect(tela.nativeElement.querySelector('section')).toBeNull();
  });

  it.each(['itens_do_edital_nao_admitidos', 'itens_do_edital_repetido'])(
    'confirma e envia a decisão e mostra a recusa %s junto da lista',
    async (codigo) => {
      const tela = preparar();
      const host = tela.nativeElement as HTMLElement;
      const select = host.querySelector('select') as HTMLSelectElement;
      select.value = 'm';
      select.dispatchEvent(new Event('change'));
      const texto = host.querySelector('textarea') as HTMLTextAreaElement;
      texto.value = 'Justificativa';
      texto.dispatchEvent(new Event('input'));
      const item = host.querySelector('input') as HTMLInputElement;
      item.value = '3.1';
      item.dispatchEvent(new Event('input'));
      host.querySelector<HTMLButtonElement>('.btn--secondary')?.click();
      host.querySelector<HTMLButtonElement>('.btn--primary')?.click();
      tela.detectChanges();
      host.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]')?.click();
      const pedido = TestBed.inject(HttpTestingController).expectOne(URL);
      expect(pedido.request.body).toEqual({
        propostaId: 'a',
        motivoId: 'm',
        justificativa: 'Justificativa',
        itensDoEdital: ['3.1'],
      });
      pedido.flush(
        {
          status: 422,
          title: 'Recusa',
          code: `uniplus.selecao.parecer_da_banca.${codigo}`,
          detail: 'Item não admitido',
        },
        {
          status: 422,
          statusText: 'Erro',
          headers: { 'Content-Type': 'application/problem+json' },
        },
      );
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
      expect(host.querySelector('#erro-item-decisao')?.textContent).toContain('Item não admitido');
      expect(texto.value).toBe('Justificativa');
    },
  );
});

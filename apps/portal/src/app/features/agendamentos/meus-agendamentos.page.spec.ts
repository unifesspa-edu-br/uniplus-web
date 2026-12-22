import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MeusAgendamentosPage } from './meus-agendamentos.page';

describe('Meus agendamentos', () => {
  async function abrir(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [MeusAgendamentosPage],
      providers: [provideRouter([])],
    }).compileComponents();
    const fixture = TestBed.createComponent(MeusAgendamentosPage);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('diz onde as sessões e a convocação aparecem', async () => {
    const tela = await abrir();

    expect(tela.querySelector('h1')?.textContent?.trim()).toBe('Meus agendamentos');
    expect(tela.textContent).toContain(
      'As sessões das bancas aparecem nesta página quando forem marcadas.',
    );
    expect(tela.textContent).toContain('A convocação é publicada na página do processo seletivo.');
    expect(tela.querySelector('a')?.getAttribute('href')).toBe('/processos');
  });

  it('não afirma que a pessoa não tem agendamento', async () => {
    const texto = (await abrir()).textContent ?? '';

    expect(texto).not.toMatch(/nenhum|não há|não tem|sem agendamento/i);
  });
});

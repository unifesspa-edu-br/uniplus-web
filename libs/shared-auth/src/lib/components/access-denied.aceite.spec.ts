import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AceitesPendentes } from '../services/aceites-pendentes.service';
import { AuthService } from '../services/auth.service';
import { PerfisDeAcessoService } from '../services/perfis-de-acesso.service';
import { PermissoesService } from '../services/permissoes.service';
import { UserContextService } from '../services/user-context.service';
import { AccessDeniedComponent } from './access-denied.component';

describe('Aceite na página de acesso negado', () => {
  const perfis = signal<readonly { aguardaAceiteDoTermo: boolean }[]>([]);
  const registrados = signal(0);
  const reabrir = vi.fn();
  const recarregar = vi.fn();

  beforeEach(() => {
    perfis.set([]);
    registrados.set(0);
    reabrir.mockReset();
    recarregar.mockReset();
    TestBed.configureTestingModule({
      imports: [AccessDeniedComponent],
      providers: [
        provideRouter([]),
        { provide: AceitesPendentes, useValue: { aceitesRegistrados: registrados, reabrir } },
        { provide: PerfisDeAcessoService, useValue: { perfis } },
        { provide: PermissoesService, useValue: { recarregar } },
        { provide: AuthService, useValue: { logout: vi.fn() } },
        { provide: UserContextService, useValue: { user: signal(null) } },
      ],
    });
  });

  it('não mostra orientação sem perfil pendente', () => {
    const fixture = TestBed.createComponent(AccessDeniedComponent);
    perfis.set([{ aguardaAceiteDoTermo: false }]);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain(
      'Seu acesso a este perfil aguarda o aceite do termo.',
    );
  });

  it('mostra orientação e reabre quando algum perfil está pendente', () => {
    perfis.set([{ aguardaAceiteDoTermo: false }, { aguardaAceiteDoTermo: true }]);
    const fixture = TestBed.createComponent(AccessDeniedComponent);
    fixture.detectChanges();
    const host = fixture.nativeElement as HTMLElement;
    expect(host.textContent).toContain('Seu acesso a este perfil aguarda o aceite do termo.');
    const botao = Array.from(host.querySelectorAll('button')).find((elemento) =>
      elemento.textContent?.includes('Ler e aceitar o termo'),
    );
    expect(botao).toBeDefined();
    botao?.click();
    expect(reabrir).toHaveBeenCalledOnce();
  });

  it('aguarda a recarga de permissões antes de navegar à raiz', async () => {
    let concluir!: () => void;
    recarregar.mockReturnValue(new Promise<void>((resolve) => (concluir = resolve)));
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AccessDeniedComponent);
    fixture.detectChanges();
    registrados.set(1);
    fixture.detectChanges();
    expect(recarregar).toHaveBeenCalledOnce();
    expect(navegar).not.toHaveBeenCalled();
    concluir();
    await fixture.whenStable();
    expect(navegar).toHaveBeenCalledWith('/');
  });
});

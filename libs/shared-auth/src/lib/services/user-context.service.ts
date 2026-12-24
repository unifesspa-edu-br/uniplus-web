import { Injectable, inject, computed } from '@angular/core';
import { AuthService } from './auth.service';

@Injectable({ providedIn: 'root' })
export class UserContextService {
  private readonly authService = inject(AuthService);

  readonly user = this.authService.userProfile;
  readonly displayName = computed(() => {
    const profile = this.user();
    if (!profile) return '';
    return profile.nomeSocial?.trim() || profile.nomeCivil;
  });
  readonly firstDisplayName = computed(() => firstNameFrom(this.displayName()));
  readonly isAuthenticated = this.authService.authenticated;
}

/** A conta de quem está autenticado, ou `null`. A renovação do token não a altera. */
export function idDaContaAutenticada(
  usuario: Pick<UserContextService, 'isAuthenticated' | 'user'>,
): string | null {
  return usuario.isAuthenticated() ? (usuario.user()?.id ?? null) : null;
}

function firstNameFrom(name: string): string {
  return name.trim().split(/\s+/u)[0] ?? '';
}

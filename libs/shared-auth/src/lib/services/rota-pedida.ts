import { Router } from '@angular/router';

export function rotaPedida(router: Router): string {
  const navegacao = router.currentNavigation();
  return navegacao ? (navegacao.finalUrl ?? navegacao.extractedUrl).toString() : router.url;
}

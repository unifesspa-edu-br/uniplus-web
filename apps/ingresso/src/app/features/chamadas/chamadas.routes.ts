import { Routes } from '@angular/router';
import { PERMISSAO } from '@uniplus/shared-auth/bootstrap';
import { permissaoGuard } from '@uniplus/shared-auth/guards';
import { ChamadaDetalhePage } from './chamada-detalhe.page';
import { ChamadasDaFasePage } from './chamadas-da-fase.page';
import { FasesDoProcessoPage } from './fases-do-processo.page';
import { ProcessosComChamadasPage } from './processos-com-chamadas.page';
import { PublicarChamadaPage } from './publicar-chamada.page';

/** O endereço leva só identificadores do processo e da chamada e a chave da fase. */
export const CHAMADAS_ROUTES: Routes = [
  { path: '', title: 'Chamadas', component: ProcessosComChamadasPage },
  { path: ':processoId', title: 'Chamadas', component: FasesDoProcessoPage },
  { path: ':processoId/:faseChave', title: 'Chamadas', component: ChamadasDaFasePage },
  {
    path: ':processoId/:faseChave/nova',
    title: 'Preparar chamada',
    component: PublicarChamadaPage,
    canActivate: [permissaoGuard(PERMISSAO.ingresso.chamadasPublicar)],
  },
  { path: ':processoId/:faseChave/:chamadaId', title: 'Chamada', component: ChamadaDetalhePage },
];

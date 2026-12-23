import { Routes } from '@angular/router';
import { ChamadaDetalhePage } from './chamada-detalhe.page';
import { ChamadasDaFasePage } from './chamadas-da-fase.page';
import { FasesDoProcessoPage } from './fases-do-processo.page';
import { ProcessosComChamadasPage } from './processos-com-chamadas.page';

/** O endereço leva só identificadores do processo e da chamada e a chave da fase. */
export const CHAMADAS_ROUTES: Routes = [
  { path: '', component: ProcessosComChamadasPage },
  { path: ':processoId', component: FasesDoProcessoPage },
  { path: ':processoId/:faseChave', component: ChamadasDaFasePage },
  { path: ':processoId/:faseChave/:chamadaId', component: ChamadaDetalhePage },
];

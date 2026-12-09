import { Injectable } from '@angular/core';
import { AnunciadorAoLeitorDeTela } from '@uniplus/shared-ui/components';

@Injectable()
export class AnuncioDaInscricao extends AnunciadorAoLeitorDeTela {
  limpar(): void {
    this.dizer('');
  }
}

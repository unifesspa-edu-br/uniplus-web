import { FormArray, FormControl, FormGroup } from '@angular/forms';
import type { AnexoEmConsulta } from '../wizard/shared/anexos-do-edital/leitura-dos-anexos-publicados';

export function grupoDoAnexo(anexo: AnexoEmConsulta) {
  return new FormGroup({
    anexo: new FormControl(anexo, { nonNullable: true }),
    nome: new FormControl(anexo.nome, { nonNullable: true }),
  });
}

export function formularioDosAnexos() {
  return new FormGroup({
    escolha: new FormControl<'manter' | 'alterar'>('manter', { nonNullable: true }),
    herdados: new FormArray<ReturnType<typeof grupoDoAnexo>>([]),
  });
}

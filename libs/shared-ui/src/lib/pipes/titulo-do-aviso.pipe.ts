import { Pipe, PipeTransform } from '@angular/core';
import { tituloDoAvisoDoEnvio } from '@uniplus/shared-core/http';

/** `tituloDoAvisoDoEnvio` no template: o título do alerta que mostra o erro de um envio. */
@Pipe({ name: 'tituloDoAviso' })
export class TituloDoAvisoPipe implements PipeTransform {
  transform = tituloDoAvisoDoEnvio;
}

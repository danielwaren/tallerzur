/**
 * Estado del clima visible, compartido entre la lluvia dibujada
 * (components/WeatherLayer) y la lluvia que suena (lib/rain-audio).
 *
 * WeatherLayer lo escribe en cada cuadro; el audio lo lee varias veces por
 * segundo. Así el sonido sigue la misma narrativa que la imagen: llueve
 * fuerte en el inicio, gotea bajo el dosel en proyectos, se oye "detrás del
 * vidrio" en nosotros y escampa en contacto.
 */
export type WeatherBus = {
  rain: number;
  wind: number;
  /** Viento horizontal instantáneo (px/s), con signo: sirve para el paneo. */
  windX: number;
  drip: number;
  condensation: number;
  /** El formulario de contacto tapa la pantalla: no llueve. */
  covered: boolean;
};

export const weatherBus: WeatherBus = {
  rain: 1,
  wind: 1,
  windX: 0,
  drip: 0,
  condensation: 0,
  covered: false,
};

# openspotter

[English](README.md) | **Español**

Spotter de IA de código abierto: revisa la técnica de cada repetición a partir de un video del
celular, como plugin de Claude Code.

> Traducción del [README en inglés](README.md), que es la versión de referencia. Si difieren, vale
> la versión en inglés.

![Revisión de peso muerto: esqueleto, recorrido de la barra y contador de repeticiones](docs/demo.gif)

Pruébalo en el celular, sin instalar nada: <https://santiagoavilez.github.io/openspotter/>. El video se
analiza en el navegador y no se sube.

## Instalación

Requiere [uv](https://docs.astral.sh/uv/getting-started/installation/).
Funciona en Windows y Linux (x86-64) y en Mac con Apple silicon. No funciona en Linux ni Windows en
ARM: mira [Versión de MediaPipe](#versión-de-mediapipe).

Desde el marketplace:

```bash
claude plugin marketplace add santiagoavilez/openspotter
claude plugin install openspotter@openspotter
```

O en un solo paso, con Claude Code 2.1.275 o posterior:

```
/plugin install openspotter --marketplace santiagoavilez/openspotter
```

O clonando el repositorio y cargándolo directamente:

```bash
git clone https://github.com/santiagoavilez/openspotter
cd openspotter
claude --plugin-dir .
```

Después, en Claude Code, comparte un video: `/openspotter:check ruta/a/sentadilla.mp4`.
La primera ejecución instala las dependencias y descarga el modelo de pose, así que tarda unos
minutos.

Soportado: sentadilla trasera y peso muerto convencional, ambos filmados de costado, y press de
banca plano, filmado en diagonal desde los pies. Filma siguiendo
[protocol/squat-side.md](protocol/squat-side.md), [protocol/deadlift-side.md](protocol/deadlift-side.md)
o [protocol/bench-diagonal.md](protocol/bench-diagonal.md) (en inglés).

### Solución de problemas

**`SSL certificate problem: unable to get local issuer certificate` al agregar el marketplace
(Windows).** Git usa su propia lista de certificados en lugar de la de Windows, y eso falla en redes
donde un antivirus o un proxy inspecciona HTTPS. Haz que Git use el almacén de certificados de
Windows, comprueba que llega a GitHub y vuelve a agregar el marketplace:

```powershell
git config --global http.sslBackend schannel
git ls-remote https://github.com/santiagoavilez/openspotter.git
```

No desactives `http.sslVerify`: eso apaga la verificación de HTTPS para todos los repositorios. El
error de SSH que aparece al lado solo significa que la máquina no tiene una clave SSH para GitHub;
con HTTPS alcanza.

## Pruébalo sin filmar

Descarga un peso muerto de ejemplo filmado de costado (el autor: 3 repeticiones y un intento
fallido; fondo desenfocado, sin metadatos ni audio) y analízalo:

```bash
curl -LO https://github.com/santiagoavilez/openspotter/releases/download/v0.1.0/deadlift-side.mp4
```

```
/openspotter:check deadlift-side.mp4
```

O con la CLI, desde un clon: `uv run openspotter analyze deadlift-side.mp4 --lift deadlift --view side`.
Debería encontrar 3 repeticiones, con despegue a los 0.8 s, 6.7 s y 13.0 s, y listar
el intento fallido en `no_lockout`, no como repetición.

## Cómo funciona

```mermaid
flowchart LR
    V[Video del celular] --> P[Pose<br/>MediaPipe]
    P --> R[Repeticiones<br/>máquina de estados sobre la altura de la cadera]
    R --> M[Métricas<br/>ángulos, profundidad, tempo]
    M --> RU[Reglas<br/>rules/squat.yaml]
    RU --> J[JSON<br/>openspotter.result.v1]
    J --> C[Coach<br/>skill de Claude Code]
```

El núcleo en Python hace todas las mediciones y es determinista: en la misma máquina, el mismo
video con las mismas reglas siempre da el mismo JSON. En otro procesador, MediaPipe ubica los
puntos de forma levemente distinta, así que los números pueden variar un poco (el conteo y los
despegues coincidieron entre una máquina Intel y una AMD). Claude solo explica esos números.
También puedes usar la CLI sola, desde un clon:

```bash
uv run openspotter analyze squat.mp4 --lift squat --view side --keyframes ./tmp
uv run openspotter analyze deadlift.mp4 --lift deadlift --view side --overlay ./tmp/overlay.mp4
uv run openspotter analyze deadlift.mp4 --lift deadlift --view side --format text --out result.json
uv run openspotter analyze bench.mp4 --lift bench --view diagonal --keyframes ./tmp
uv run openspotter schema   # imprime el JSON Schema del resultado
```

`--format text` imprime un reporte en texto en vez del JSON: la corrección principal con su
indicación y después cada repetición. Sale de plantillas, sin ningún modelo ni suscripción. Por
ahora el reporte está en inglés. `--out ARCHIVO` siempre escribe el JSON, así que una sola corrida
da las dos cosas.

`--keyframes DIR` escribe un JPG anotado por repetición (fondo de la sentadilla y del press de
banca, despegue del peso muerto). `--overlay ARCHIVO.mp4` escribe el video completo con el esqueleto, el recorrido seguido
(la cadera en la sentadilla, la barra en el peso muerto y el press de banca, dibujado solo durante una repetición y
reiniciado en cada una) y la repetición en curso. Sirve para revisar la detección a ojo. Es un MP4
con la resolución original, así que un clip en 4K da un archivo grande.

Códigos de salida: `0` éxito, `2` entrada inválida, `3` no se detectó a nadie, `4` no se pudo
descargar o verificar el modelo de pose (primera ejecución sin red). El JSON se escribe antes que
los keyframes y el overlay: si alguno de esos falla, el código de salida es `2`, pero el análisis
ya está escrito. `--out` y `--overlay` se niegan a sobrescribir el video de entrada.

### Detección de repeticiones

La altura de la cadera se normaliza por el largo del muslo (la mediana de la distancia
cadera-rodilla en el video), se suaviza con un promedio móvil de 0.2 s y se mide desde la altura
de parado, que se busca en una ventana centrada de 10 s y no en todo el video, para que una cámara
que se desplaza despacio no pierda repeticiones. Una máquina de estados con histéresis recorre
arriba → bajando → fondo → subiendo → arriba:

| Umbral | Valor (largos de muslo) |
|---|---|
| La repetición empieza cuando la cadera baja respecto de parado más de | 0.25 |
| La repetición termina cuando la cadera vuelve a menos de | 0.10 |
| Bajando pasa a subiendo después de subir desde el fondo | 0.10 |
| Recorrido mínimo para contar como repetición | 0.5 |
| Duración mínima de una repetición | 0.6 s |
| Ventana para la posición de reposo | 10 s |

La detección empieza recién cuando se ve a la persona parada, así que sacar la barra del rack,
caminar hacia atrás y un video que empieza a mitad de una repetición no se cuentan.

### Peso muerto

MediaPipe no tiene un punto para la barra, así que **la muñeca reemplaza a la barra**. La misma
máquina de estados corre sobre la barra subiendo desde el piso (posición de reposo: barra en el
piso; pico: bloqueo). El despegue es el primer cuadro en que la barra sube más rápido que 0.5
largos de muslo/s: el movimiento más lento es la preparación, cuando la muñeca sube un poco
mientras se acomoda la cadera.
Una repetición solo cuenta si en algún momento el torso queda a menos de 30° de la vertical
(bloqueo): un intento fallido mueve la barra pero deja a la persona inclinada sobre ella, así que
aparece en `no_lockout` con sus tiempos y no en `reps`. Si sus puntos se ven demasiado mal para
evaluarlo, o no se ve a la persona en todos los cuadros, no se lista. El
momento del bloqueo es el primer cuadro en que el torso queda a menos de 10° de su ángulo más
vertical en la repetición, no el cuadro con la barra más alta: el punto de la muñeca salta hacia
arriba cuando empieza la bajada, y cuánto salta cambia según el procesador.

| Métrica | Significado |
|---|---|
| `torso_angle_liftoff_deg` | línea hombro-cadera respecto de la vertical, en el despegue |
| `torso_angle_change_early_deg` | lo máximo que se inclina el torso más allá de la postura que ya tenía, desde medio segundo antes del despegue hasta el primer 30% de la subida de la barra (suavizado en 0,2 s). 0 si solo sube, alto si la cadera sube antes que la barra (`hips_rise_first` por encima de 8°) |
| `bar_drift` | mayor desplazamiento horizontal de la muñeca durante el tirón, en largos de muslo (`bar_drift` por encima de 0.25) |
| `pull_s`, `lower_s`, `pull_slowdown_pct` | tempo y un indicador aproximado de fatiga |

Los dos límites son borradores en `rules/deadlift.yaml`. Bajar la cadera y volver a donde
estaba al empezar el tirón es acomodarse, no una falla.

### Press de banca

Se filma en diagonal desde los pies (de costado, los discos tapan el brazo abajo). La muñeca vuelve
a reemplazar a la barra, medida desde la cadera en **largos de torso** (hombro-cadera), lo que
compensa una cámara que se mueve. La posición de reposo es la barra arriba con los brazos
extendidos; una repetición cuenta cuando la barra recorre al menos 0.35 largos de torso. Sacar y
dejar la barra en el rack no se cuenta. A veces MediaPipe invierte el esqueleto de la cabeza a los
pies o salta a quien asiste o a alguien en el fondo: se descartan los cuadros en que el torso
apunta al revés o la cadera salta más de 0.75 largos de torso, y las repeticiones con muchos de
esos cuadros reciben `low_confidence`. Una repetición no se cuenta si se vio de verdad menos de la
mitad de su recorrido. Los tramos de un segundo o más en que no se ve a quien levanta aparecen en
`untracked`: ahí pueden faltar repeticiones. Como la muñeca es la barra, una repetición también recibe
`low_confidence` cuando la muñeca sola se ve mal. Los keyframes y el overlay tampoco dibujan los
cuadros descartados, y `ascent_slowdown_pct` se mide contra la repetición más rápida que se puede
evaluar.

| Métrica | Significado |
|---|---|
| `range_pct` | recorrido de la barra como porcentaje de la mediana de la serie (`short_range` por debajo de 75%); `null` cuando ninguna repetición de la serie se puede evaluar |
| `hip_rise` | cuánto sube la cadera hacia la altura de los hombros durante la repetición, en largos de torso (`hips_off_bench` por encima de 0.25) |
| `bottom_pause_s` | tiempo sin interrupción con la barra en el pecho (a menos de 0.05 largos de torso del fondo); se mide, no es una falla |
| `descent_s`, `ascent_s`, `ascent_slowdown_pct` | tempo y un indicador aproximado de fatiga; la pausa no entra ni en la bajada ni en la subida |

`range_pct` compara cada repetición con el resto de la serie, porque el ángulo de la cámara cambia
cuánto recorrido muestra la imagen: si todas las repeticiones son cortas, no se marca ninguna. La
cadera que sube también alarga el recorrido medido, así que una repetición con las dos fallas
puede mostrar solo `hips_off_bench`. El movimiento horizontal de la barra no es una falla. No se
miden la apertura de los codos, la posición de las muñecas, la barra despareja ni la posición de
las escápulas. Los dos límites son borradores en `rules/bench.yaml`, y todavía ningún clip grabado
tiene alguna de las dos fallas.

### Versión de MediaPipe

`mediapipe==0.10.33`, la última versión que no envía métricas de uso a Google. Las siguientes las
envían ([nunca el video](https://github.com/google-ai-edge/mediapipe/issues/6291)) y no dan forma de
apagarlo. openspotter 0.2.0 y las anteriores usaban la 1.5.0, que sí las envía: actualiza para
evitarlo. Los puntos del cuerpo fueron idénticos con las dos versiones en los dos videos comparados.
Esta versión no está disponible para Linux ni Windows en ARM.

También está fijada para que la salida sea determinista. MediaPipe depende de
`opencv-contrib-python`, así que openspotter usa esa variante en lugar de `opencv-python` (las dos
instalan `cv2` y chocan).

El modelo `pose_landmarker_full` se descarga en el primer uso a `~/.cache/openspotter/models/` y se
verifica contra un SHA-256 fijo. Nunca se commitea.

## Decisiones de diseño

Las decisiones de producto y sus tradeoffs están en [docs/adr](docs/adr/README.md) (en inglés).

## Privacidad

El video se procesa localmente y nunca se sube. Lo único que se descarga es el modelo de pose.
La skill de Claude Code responde solo con el JSON. Escribe los keyframes anotados (un JPG por
repetición) en una carpeta temporal local, pero no los abre salvo que se lo pidas. Antes de
abrirlos te avisa que son cuadros completos, con todas las caras que aparezcan, y que se envían al
proveedor del modelo como cualquier imagen que compartas en un chat.

## Limitaciones

- **La profundidad es aproximada.** El punto de cadera de MediaPipe es la articulación, no el
  pliegue de la cadera.
- **No detecta flexión de la columna.** El torso es una sola línea hombro-cadera.
- **No hay centímetros ni m/s.** Sin una escala real, todo es relativo al largo del muslo.
- **En el peso muerto, la barra es la muñeca.** El desplazamiento y los tiempos de la barra son
  aproximados.
- **Por ahora, sentadilla y peso muerto de costado y press de banca en diagonal.** Otra vista
  distorsiona los números, así que esas repeticiones reciben la marca `wrong_view` y no se
  evalúan. Se detecta por cuánto se separan los hombros y las caderas izquierdos y derechos en
  relación con el torso (`view_width_ratio`): de costado se superponen. El límite de 0.3 es un
  borrador: una vista trasera a 3/4 midió 0.41 y una vista de espaldas 0.55. El límite del press
  de banca acepta de 0.35 a 0.8: las repeticiones en diagonal midieron entre 0.40 y 0.63 y las de
  costado entre 0.18 y 0.31.
- **Una persona en cuadro.** openspotter sigue a una persona; si hay alguien asistiendo o en el
  fondo puede seguir a la equivocada, sobre todo en el press de banca.
- **Umbrales en borrador.** Los `rules/*.yaml` todavía no fueron revisados por coaches
  ([CONTRIBUTING.md](CONTRIBUTING.md)).

## No es consejo médico

openspotter da devoluciones sobre la técnica. No diagnostica nada ni promete nada sobre lesiones.
Si algo te duele, consulta a un profesional.

## Hoja de ruta

- **M1:** ~~video con overlay (esqueleto, recorrido de la cadera y número de repetición)~~ (hecho:
  `--overlay`), ~~el GIF de demo~~ (hecho). Detección del disco para tener escala real (45 cm),
  centímetros, recorrido de la barra y m/s.
- **M2:** ~~peso muerto de costado (ángulo de la espalda en el despegue, desplazamiento de la
  barra, cadera que sube antes que la barra)~~ (hecho) y ~~press de banca en diagonal~~ (hecho).
  Sentadilla de frente (rodillas hacia adentro, desplazamiento de la cadera).
- **M3, evaluaciones con coaches:** ~~una página para etiquetar clips con botones~~ (hecho: [`web/`](web/README.md)), acuerdo entre coaches, precisión y recall por falla, y una
  comparación con Claude Code solo, sin el plugin. Los números van en este README.
- **M4:** exportador opcional a openGym (`exporters/opengym.py`, con un token de Workouts). El
  núcleo no se toca. Registras la sesión en openGym como siempre, filmas una serie y después
  pones su corrección principal como nota de esa serie, por ejemplo `openspotter: hips rose first
  on 2 of 3 reps (worst 14°, draft limit 8°). Cue: Chest and hips up together.` (la nota está en
  inglés por ahora); los pesos y las reps quedan como los registraste. La serie es `--set N`
  (series de trabajo desde 1, sin contar la entrada en calor), si no la única serie de trabajo con
  video, si no la única hecha con las reps detectadas; si no, lista las series y pregunta. Una
  nota tuya nunca se pisa: la línea va después, con la indicación acortada para entrar en 140
  caracteres, y no se escribe nada si ni así entra. El video
  nunca sale de tu máquina: el exportador lee la parte de tu perfil que
  el token puede ver desde el servidor de openGym que indiques y la vuelve a escribir ahí con la
  nota agregada (`https://` salvo que el servidor esté en esta máquina):
  `uv run --env-file .env python -m exporters.opengym result.json [--date YYYY-MM-DD] [--set N]`
  con `OPENGYM_TOKEN` (y opcionalmente `OPENGYM_URL`, por defecto `http://localhost:8080`) en un
  `.env` copiado de `.env.example`; por defecto, la última sesión; `--exercise ID` para un
  ejercicio personalizado.
- **M5:** publicar en PyPI para instalar con `uv tool install openspotter`. Antes, los archivos de
  reglas tienen que viajar dentro del paquete: hoy se leen del repositorio, así que solo funciona
  desde un clon.

## Licencia

[MIT](LICENSE)

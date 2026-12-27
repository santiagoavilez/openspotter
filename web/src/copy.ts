// Every text on the page, in both languages. A text missing in one of them is a type error.
import type { FaultCopies, Lift } from "./labels";

const en = {
  title: "openspotter: judging table",
  switchTo: { name: "Español", lang: "es" },
  table: "judging table",
  finishedOf: (done: number, all: number) => `${done} of ${all} clips finished`,
  changeFolder: "Change folder",
  changeVideos: "Change videos",
  handIn: "Hand in",
  notices: {
    notSaved: () =>
      "This browser is not keeping your calls. Download them before closing the page.",
    unreadable: () =>
      "Some videos could not be read. If they are in the cloud, download them first.",
    taken: (names: string) => `Not added, there is already a video with that name: ${names}`,
    repeated: (names: string) => `Left out, because the name is in more than one folder: ${names}`,
    noVideos: () => "No videos in there.",
    renamed: () =>
      "The gallery changed the names of these videos, and your calls could not be matched to them. Choose them from the Files app.",
  },
  lifts: { squat: "squat", deadlift: "deadlift", bench: "bench" } satisfies Record<Lift, string>,
  faults: {
    squat: {
      shallow_depth: { name: "Shallow", hint: "Hips stay above knee height" },
      torso_lean: { name: "Torso lean", hint: "Chest drops too far at the bottom" },
      knees_in: { name: "Knees in", hint: "Knees cave toward each other" },
    },
    deadlift: {
      hips_rise_first: { name: "Hips first", hint: "Hips rise before the bar does" },
      bar_drift: { name: "Bar drift", hint: "Bar moves away from the legs" },
    },
    bench: {
      short_range: { name: "Short range", hint: "Bar stops before the chest" },
      hips_off_bench: { name: "Hips off bench", hint: "Hips leave the bench on the press" },
    },
  } satisfies FaultCopies,
  welcome: {
    headline: ["You are", "the referee"] as [string, string],
    intro:
      "openspotter checks lifting form from phone videos. Your calls tell us how often it agrees with a real coach.",
    folder: "Choose the clips folder",
    single: "Choose videos",
    privacy: "The videos stay on this device. Your browser may say “upload”: nothing is sent.",
    steps: [
      ["Watch", "Play the clip at your own pace, down to one frame at a time."],
      [
        "Mark",
        "Tap the button or press M at the bottom of a squat or bench rep, or at the lockout of a deadlift.",
      ],
      ["Judge", "Tap what you saw. No fault means a white light."],
    ] as [string, string][],
  },
  list: {
    label: "Clips",
    add: "+ Add video",
    chooseLift: "choose a lift",
    finished: "finished",
    marked: (reps: number) => `${reps} marked`,
    toDo: "to do",
  },
  player: {
    label: "Video",
    cannotPlay:
      "This browser cannot play this clip. Try Chrome or Edge, or ask for an H.264 MP4 copy with the same file name.",
    stopped:
      "The browser stopped playing this clip. Your calls are kept. If trying again does not help, choose the video again.",
    retry: "Try again",
    position: "Position in the clip",
    play: "Play",
    pause: "Pause",
    back: "Back one frame",
    forward: "Forward one frame",
    speed: "Speed",
    mark: "Mark a rep",
  },
  verdict: {
    label: "Your calls",
    lift: "Lift",
    empty:
      "Mark each rep with the button or M: at the bottom of a squat or bench rep, at the lockout of a deadlift. Skip a rep already under way when the clip starts.",
    reps: "Reps",
    rep: (n: number) => `Rep ${n}`,
    repCall: (n: number, faults: boolean, time?: string) =>
      `Rep ${n}${time ? ` at ${time}` : ""}, ${faults ? "with faults" : "no faults"}`,
    chooseLift: "Choose the lift above to see its faults.",
    notes: "Anything else you saw (optional)",
    remove: "Remove this rep",
    finish: "Finish this clip",
    reopen: "Reopen this clip",
    removeClip: "Take this video off the list",
  },
  handInDialog: {
    title: "Hand in your calls",
    finished: (n: number) => `${n} ${n === 1 ? "clip" : "clips"} finished.`,
    open: (n: number) => `${n} still open and left out: finish them first to include them.`,
    code: "Your code",
    codeHint: "The one you were given. Not your name: the files may be published.",
    download: "Download both files and send them back:",
    labels: "1. Labels",
    counts: "2. Rep counts",
    close: "Close",
  },
  trial: {
    title: "openspotter: phone trial",
    heading: "Phone trial",
    intro:
      "Analyzes a clip on this device to see how long it takes. The video is not sent. The first time it downloads about 40 MB: use Wi-Fi, and keep this page open until it ends.",
    clip: "Video",
    lifts: {
      squat: "squat, from the side",
      deadlift: "deadlift, from the side",
      bench: "bench, from the diagonal",
    } satisfies Record<Lift, string>,
    processor: "Processor",
    gpu: "graphics (GPU)",
    cpu: "main (CPU)",
    start: "Analyze",
    steps: {
      model: "Loading the pose model…",
      frames: "Looking at each frame…",
      python: "Loading the analysis…",
      analysis: "Analyzing…",
    },
    failed: (message: string) => `It could not finish: ${message}`,
    took: (seconds: number, clip: number) => `${seconds} s for a clip of ${clip} s`,
    found: (reps: number) => `Reps found: ${reps}`,
    untracked: (spans: string) =>
      `The lifter was out of sight at ${spans}. Reps in there may be missing.`,
    noLockout: (spans: string) => `Attempt without lockout, not counted: ${spans}.`,
    noFaults: "no faults",
    gates: {
      low_confidence: "not judged, the body is hard to see",
      wrong_view: "not judged, the camera angle is off",
    },
    copy: "Copy the report",
    copied: "Copied",
  },
};

export type Copy = typeof en;
export type Notice = keyof Copy["notices"];

const es: Copy = {
  title: "openspotter: mesa de jueces",
  switchTo: { name: "English", lang: "en" },
  table: "mesa de jueces",
  finishedOf: (done, all) => `${done} de ${all} videos terminados`,
  changeFolder: "Cambiar carpeta",
  changeVideos: "Cambiar videos",
  handIn: "Entregar",
  notices: {
    notSaved: () =>
      "Este navegador no está guardando tus decisiones. Descárgalas antes de cerrar la página.",
    unreadable: () =>
      "Algunos videos no se pudieron leer. Si están en la nube, descárgalos primero.",
    taken: (names) => `No se agregó, ya hay un video con ese nombre: ${names}`,
    repeated: (names) => `Quedaron afuera porque el nombre está en más de una carpeta: ${names}`,
    noVideos: () => "Ahí no hay videos.",
    renamed: () =>
      "La galería cambió el nombre de estos videos y no se podría saber a cuál corresponde cada marca. Elígelos desde la app Archivos.",
  },
  lifts: { squat: "sentadilla", deadlift: "peso muerto", bench: "banca" },
  faults: {
    squat: {
      shallow_depth: {
        name: "Poca profundidad",
        hint: "La cadera queda por encima de las rodillas",
      },
      torso_lean: { name: "Torso inclinado", hint: "El pecho baja demasiado en el fondo" },
      knees_in: { name: "Rodillas adentro", hint: "Las rodillas se juntan" },
    },
    deadlift: {
      hips_rise_first: { name: "Cadera primero", hint: "La cadera sube antes que la barra" },
      bar_drift: { name: "Barra lejos", hint: "La barra se separa de las piernas" },
    },
    bench: {
      short_range: { name: "Recorrido corto", hint: "La barra frena antes del pecho" },
      hips_off_bench: {
        name: "Cadera en el aire",
        hint: "La cadera se despega del banco al empujar",
      },
    },
  },
  welcome: {
    headline: ["Tú eres", "el juez"],
    intro:
      "openspotter revisa la técnica de levantamiento en videos de celular. Tus decisiones nos dicen cuántas veces coincide con un coach de verdad.",
    folder: "Elegir la carpeta de videos",
    single: "Elegir videos",
    privacy:
      "Los videos se quedan en este dispositivo. El navegador puede decir “subir”: no se envía nada.",
    steps: [
      ["Mira", "Reproduce el video a tu ritmo, hasta de a un cuadro por vez."],
      [
        "Marca",
        "Toca el botón o pulsa M en el fondo de la sentadilla o del press de banca, o en el bloqueo del peso muerto.",
      ],
      ["Juzga", "Toca lo que viste. Sin fallas, la luz es blanca."],
    ],
  },
  list: {
    label: "Videos",
    add: "+ Agregar video",
    chooseLift: "elige el ejercicio",
    finished: "terminado",
    marked: (reps) => `${reps} ${reps === 1 ? "marcada" : "marcadas"}`,
    toDo: "pendiente",
  },
  player: {
    label: "Video",
    cannotPlay:
      "Este navegador no puede reproducir este video. Prueba con Chrome o Edge, o pide una copia en MP4 H.264 con el mismo nombre de archivo.",
    stopped:
      "El navegador dejó de reproducir este video. Tus marcas están guardadas. Si no alcanza con intentar de nuevo, vuelve a elegir el video.",
    retry: "Intentar de nuevo",
    position: "Posición en el video",
    play: "Ver",
    pause: "Pausa",
    back: "Un cuadro atrás",
    forward: "Un cuadro adelante",
    speed: "Velocidad",
    mark: "Marcar rep",
  },
  verdict: {
    label: "Tus decisiones",
    lift: "Ejercicio",
    empty:
      "Marca cada repetición con el botón o con M: en el fondo de la sentadilla o del press de banca, en el bloqueo del peso muerto. Saltea la que ya estaba en curso cuando empieza el video.",
    reps: "Repeticiones",
    rep: (n) => `Repetición ${n}`,
    repCall: (n, faults, time) =>
      `Repetición ${n}${time ? ` en ${time}` : ""}, ${faults ? "con fallas" : "sin fallas"}`,
    chooseLift: "Elige el ejercicio arriba para ver sus fallas.",
    notes: "Algo más que hayas visto (opcional)",
    remove: "Quitar esta repetición",
    finish: "Terminar este video",
    reopen: "Reabrir este video",
    removeClip: "Quitar este video de la lista",
  },
  handInDialog: {
    title: "Entrega tus decisiones",
    finished: (n) => `${n} ${n === 1 ? "video terminado" : "videos terminados"}.`,
    open: (n) =>
      n === 1
        ? "1 sigue abierto y queda afuera: para incluirlo, termínalo primero."
        : `${n} siguen abiertos y quedan afuera: para incluirlos, termínalos primero.`,
    code: "Tu código",
    codeHint: "El que te dieron. No tu nombre: los archivos pueden publicarse.",
    download: "Descarga los dos archivos y envíalos de vuelta:",
    labels: "1. Etiquetas",
    counts: "2. Repeticiones",
    close: "Cerrar",
  },
  trial: {
    title: "openspotter: prueba en el celular",
    heading: "Prueba en el celular",
    intro:
      "Analiza un video en este dispositivo para ver cuánto tarda. El video no se envía. La primera vez descarga unos 40 MB: usa wifi y deja esta página abierta hasta que termine.",
    clip: "Video",
    lifts: {
      squat: "sentadilla, de costado",
      deadlift: "peso muerto, de costado",
      bench: "banca, en diagonal",
    },
    processor: "Procesador",
    gpu: "gráfico (GPU)",
    cpu: "principal (CPU)",
    start: "Analizar",
    steps: {
      model: "Cargando el modelo…",
      frames: "Mirando cada cuadro…",
      python: "Cargando el análisis…",
      analysis: "Analizando…",
    },
    failed: (message) => `No se pudo terminar: ${message}`,
    took: (seconds, clip) => `${seconds} s para un video de ${clip} s`,
    found: (reps) => `Repeticiones encontradas: ${reps}`,
    untracked: (spans) =>
      `Se perdió de vista a la persona en ${spans}. Pueden faltar repeticiones de esos momentos.`,
    noLockout: (spans) => `Intento sin bloqueo, no se cuenta: ${spans}.`,
    noFaults: "sin fallas",
    gates: {
      low_confidence: "sin juzgar, el cuerpo se ve mal",
      wrong_view: "sin juzgar, el ángulo de la cámara no sirve",
    },
    copy: "Copiar el informe",
    copied: "Copiado",
  },
};

export type Language = "en" | "es";
export const COPY: Record<Language, Copy> = { en, es };

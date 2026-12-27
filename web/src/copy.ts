// Every text on the page, in both languages. A text missing in one of them is a type error.
import type { FaultCopies, GateFlag, Lift } from "./labels";
import type { TipItem } from "./types/result";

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
      "The browser stopped playing this clip. Nothing was lost. If trying again does not help, choose the video again.",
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
  review: {
    title: "openspotter: review a clip",
    heading: "Review your lift",
    intro:
      "Choose the lift and a video of one set. You will see what to correct and on which reps.",
    howToFilm: "How to film it",
    film: {
      squat: [
        "From the side, with the phone at hip height.",
        "3 to 4 m away, with your whole body, the bar and both feet in frame.",
        "Start recording while standing, before the first rep.",
      ],
      deadlift: [
        "From the side, with the phone between knee and hip height.",
        "3 to 4 m away, with your whole body, the bar and both feet in frame.",
        "Start recording with the bar on the floor.",
      ],
      bench: [
        "In diagonal from the feet end, about 45°, with the phone at bench height.",
        "The bar, the near hand and the whole bench in frame.",
        "Start recording before you unrack.",
      ],
    } satisfies Record<Lift, string[]>,
    filmAll: ["The phone on something fixed, good light and nobody else in frame."],
    choose: "Choose the video",
    privacy:
      "The video stays on this device: nothing is sent. The first time, the page downloads about 40 MB, so use Wi-Fi.",
    steps: {
      model: "Loading the pose model…",
      frames: "Looking at each frame…",
      python: "Loading the analysis…",
      analysis: "Analyzing…",
    },
    keepOpen: "It takes several times the length of the video. Keep this page open until it ends.",
    clipErrors: {
      unreadable:
        "This browser cannot read this video. Try another one, or an H.264 MP4 copy of it.",
      nobody: "Nobody could be seen in this video. Film it as described below and try again.",
    },
    failed: (message: string) => `It could not finish: ${message}`,
    tryAgain: "Try another way",
    tryAgainMeans:
      "It analyzes the same video again with another method, which may see what this one missed. It takes a while.",
    betterOfTwo: "This is the better of two tries.",
    secondFailed: "The second try could not finish. This is the result of the first one.",
    fix: "Main fix",
    fixAtLimit: "Main fix, but at the limit: it could go either way",
    cue: (english: string) => english,
    onReps: (reps: number[]) =>
      reps.length === 1 ? `On rep ${reps.join("")}.` : `On reps ${reps.join(", ")}.`,
    judged: (judged: number, all: number) => `${judged} of ${all} reps judged.`,
    unjudged: "No rep could be judged",
    empty: "No reps found",
    untracked: (spans: string) =>
      `The lifter was out of sight at ${spans}. Reps in there may be missing.`,
    noLockout: (spans: string) => `Attempt without lockout, not counted as a rep: ${spans}.`,
    reps: (n: number) => `${n} ${n === 1 ? "rep" : "reps"}`,
    noFaults: "No faults",
    depthAtLimit: "Depth at the limit",
    tips: {
      bar_farther: "The bar went farther from your legs than in the other reps.",
    } satisfies Record<TipItem["tip"], string>,
    limitMeans: "At the limit: so close that the same rep could pass or not.",
    gates: {
      low_confidence: "Not judged: the body is hard to see",
      wrong_view: "Not judged: the camera angle is off",
    } satisfies Record<GateFlag, string>,
    draft: "The limits are a draft: no coach has reviewed them yet.",
    skeletonAlone: "Skeleton only",
    ghost: (n: number) => `Ghost: rep ${n}`,
    ghostMeans: (n: number) =>
      `On the reps with faults, the dashed line is rep ${n}, which had none, at the same point of the lift. It compares positions, not speed.`,
    noGhost: "No rep was clean enough to draw over the ones with faults.",
    another: "Review another video",
  },
};

export type Copy = typeof en;
export type Notice = keyof Copy["notices"];

/** Keyed by the cue in `rules/`: when a coach rewrites one, the page shows the new English text rather
 * than an old translation, and a test asks for the missing one. */
const SPANISH_CUES: Partial<Record<string, string>> = {
  "Sit deeper, hips down to knee height or lower.":
    "Baja más, con la cadera a la altura de las rodillas o por debajo.",
  "Keep your chest up at the bottom.": "Mantén el pecho arriba en el fondo.",
  "Chest and hips up together.": "Sube el pecho y la cadera a la vez.",
  "Keep the bar close to your legs all the way up.":
    "Mantén la barra pegada a las piernas durante toda la subida.",
  "Keep the bar close, as if bending it around your legs, with your lats tight.":
    "Mantén la barra cerca, como si quisieras doblarla alrededor de las piernas, y activa el dorsal.",
  "Bring the bar all the way down to your chest.": "Baja la barra hasta el pecho.",
  "Keep your hips on the bench as you press.": "Mantén la cadera en el banco al empujar.",
};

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
      "El navegador dejó de reproducir este video. No se perdió nada. Si no alcanza con intentar de nuevo, vuelve a elegir el video.",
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
  review: {
    title: "openspotter: revisa un video",
    heading: "Revisa tu técnica",
    intro: "Elige el ejercicio y un video de una serie. Verás qué corregir y en qué repeticiones.",
    howToFilm: "Cómo filmarlo",
    film: {
      squat: [
        "De costado, con el celular a la altura de la cadera.",
        "A 3 o 4 m, con todo el cuerpo, la barra y los dos pies en cuadro.",
        "Empieza a grabar de pie, antes de la primera repetición.",
      ],
      deadlift: [
        "De costado, con el celular entre la altura de la rodilla y la de la cadera.",
        "A 3 o 4 m, con todo el cuerpo, la barra y los dos pies en cuadro.",
        "Empieza a grabar con la barra en el piso.",
      ],
      bench: [
        "En diagonal desde los pies, a unos 45°, con el celular a la altura del banco.",
        "La barra, la mano más cercana y todo el banco en cuadro.",
        "Empieza a grabar antes de sacar la barra.",
      ],
    },
    filmAll: ["El celular en algo fijo, buena luz y nadie más en cuadro."],
    choose: "Elegir el video",
    privacy:
      "El video se queda en este dispositivo: no se envía nada. La primera vez, la página descarga unos 40 MB: usa wifi.",
    steps: {
      model: "Cargando el modelo…",
      frames: "Mirando cada cuadro…",
      python: "Cargando el análisis…",
      analysis: "Analizando…",
    },
    keepOpen:
      "Tarda varias veces lo que dura el video. Deja esta página abierta hasta que termine.",
    clipErrors: {
      unreadable:
        "Este navegador no puede leer este video. Prueba con otro, o con una copia en MP4 H.264.",
      nobody:
        "No se pudo ver a nadie en este video. Fílmalo como se indica abajo y vuelve a intentar.",
    },
    failed: (message) => `No se pudo terminar: ${message}`,
    tryAgain: "Probar de otra forma",
    tryAgainMeans:
      "Analiza el mismo video otra vez con otro método, que puede ver lo que este no vio. Tarda un rato.",
    betterOfTwo: "Este es el mejor de dos intentos.",
    secondFailed: "El segundo intento no pudo terminar. Este es el resultado del primero.",
    fix: "Corrección principal",
    fixAtLimit: "Corrección principal, pero en el límite: podría ir para cualquier lado",
    cue: (english) => SPANISH_CUES[english] ?? english,
    onReps: (reps) =>
      reps.length === 1
        ? `En la repetición ${reps.join("")}.`
        : `En las repeticiones ${reps.join(", ")}.`,
    judged: (judged, all) =>
      `${judged} de ${all} ${all === 1 ? "repetición evaluada" : "repeticiones evaluadas"}.`,
    unjudged: "No se pudo evaluar ninguna repetición",
    empty: "No se encontraron repeticiones",
    untracked: (spans) =>
      `Se perdió de vista a la persona en ${spans}. Pueden faltar repeticiones de esos momentos.`,
    noLockout: (spans) => `Intento sin bloqueo, no se cuenta como repetición: ${spans}.`,
    reps: (n) => `${n} ${n === 1 ? "repetición" : "repeticiones"}`,
    noFaults: "Sin fallas",
    depthAtLimit: "Profundidad en el límite",
    tips: {
      bar_farther: "Alejaste la barra más que en las otras repeticiones.",
    },
    limitMeans: "En el límite: tan cerca que la misma repetición podría pasar o no.",
    gates: {
      low_confidence: "Sin evaluar: el cuerpo se ve mal",
      wrong_view: "Sin evaluar: el ángulo de la cámara no sirve",
    },
    draft: "Los límites son un borrador: todavía no los revisó ningún coach.",
    skeletonAlone: "Solo esqueleto",
    ghost: (n) => `Fantasma: rep. ${n}`,
    ghostMeans: (n) =>
      `En las repeticiones con fallas, la línea punteada es la repetición ${n}, que no tuvo ninguna, en el mismo punto del movimiento. Compara posiciones, no velocidad.`,
    noGhost:
      "Ninguna repetición salió lo bastante limpia para dibujarla sobre las que tienen fallas.",
    another: "Revisar otro video",
  },
};

export type Language = "en" | "es";
export const COPY: Record<Language, Copy> = { en, es };

// Every text on the page, in both languages. A text missing in one of them is a type error.
import type { FaultCopies, GateFlag, Lift, MeasuredFault } from "./labels";
import type { FeedbackItem } from "./types/result";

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
    trim: {
      heading: "Keep only the set",
      how: "Move the ends of the yellow bar to leave out what is not the set: the less video, the shorter the wait. Leave a couple of seconds before the first rep and after the last one.",
      start: "Start of the part to analyze",
      end: "End of the part to analyze",
      kept: (kept: number, all: number) => `${kept.toFixed(0)} of ${all.toFixed(0)} s`,
      analyze: "Analyze",
      back: "Choose another video",
    },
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
    limitMeans: "So close to the limit that the same rep could pass or not.",
    state: "Rep",
    states: { good: "Good", fix: "To correct", unsure: "Not reliable" },
    phases: (lift: Lift) => ({
      up: "Up",
      hold: lift === "bench" ? "On the chest" : "At the top",
      down: "Down",
    }),
    movement: {
      squat: "Hip height",
      deadlift: "Bar height",
      bench: "Bar height",
    } satisfies Record<Lift, string>,
    movementMeans: "Height through the clip. The table below has the seconds of each phase.",
    movementHow: "Touch the curve to take the video there.",
    movementGray: "Gray: between reps, or not judged.",
    measures: {
      names: {
        shallow_depth: "Hip below the knee",
        torso_lean: "Torso lean at the bottom",
        hips_rise_first: "The chest dropped",
        bar_drift: "The bar moved away",
        short_range: "Bar travel",
        hips_off_bench: "The hips rose",
      } satisfies Record<MeasuredFault, string>,
      units: {
        deg: (n: string) => `${n}°`,
        thigh: (n: string) => `${n}% of your thigh`,
        torso: (n: string) => `${n}% of your torso`,
        pct: (n: string) => `${n}% of your usual`,
      } satisfies Record<FeedbackItem["unit"], (n: string) => string>,
      against: (name: string, value: string, limit: string) =>
        `${name}: ${value} (limit ${limit}).`,
    },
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
    note: {
      // In English, the words of exporters/opengym.py: tests/opengym_notes.json pins both.
      faults: {
        shallow_depth: "hips stayed above the knee",
        torso_lean: "the torso leaned forward at the bottom",
        hips_rise_first: "hips rose first",
        bar_drift: "the bar drifted away from the legs",
        short_range: "the bar stopped short of the set's usual depth",
        hips_off_bench: "the hips came off the bench",
      } satisfies Record<MeasuredFault, string>,
      units: { deg: "°", thigh: " thigh", torso: " torso", pct: "%" } satisfies Record<
        FeedbackItem["unit"],
        string
      >,
      fault: (
        fault: string,
        hit: number,
        judged: number,
        worst: string,
        limit: string,
        draft: boolean,
      ) =>
        `${fault} on ${hit} of ${judged} reps (worst ${worst}, ${draft ? "draft " : ""}limit ${limit}).`,
      clean: (judged: number, all: number, draft: boolean) =>
        `${judged} of ${all} reps judged, no flags (${draft ? "draft" : "reviewed"} limits).`,
      cue: "Cue:",
    },
    copyResult: {
      heading: "Take it with you",
      openGym: "Copy the note for openGym",
      openGymHow:
        "In openGym, open the menu of the set, tap Note and paste it. If it already has a note, paste this one after it.",
      claude: "Copy for Claude",
      claudeHow:
        "Paste it in Claude to go over the set rep by rep. It carries the measured numbers and instructions, with no pictures.",
      copied: "Copied",
      failed: "This browser did not let the page copy. Copy it from here:",
    },
    saved: {
      heading: "Your analyses",
      where:
        "They are only in this browser, without the videos. It can delete them: when you clear its data, when it runs out of space or, in some, after days without opening this page.",
      blocked: "This browser does not let the page save analyses.",
      kept: "Saved in this browser, without the video. You will find it on the first screen.",
      refused:
        "This browser did not let the page save this analysis: you will lose it when you close the page.",
      delete: "Delete",
      confirmDelete: (label: string) => `Delete this analysis? ${label}`,
      chooseClip: "Choose its video",
      chooseClipMeans:
        "The video was not saved. Choose it again to see it with the skeleton over it; nothing is analyzed again.",
      otherClip: "That is not the video of this analysis. Choose the same one.",
      likelyClip:
        "It lasts the same, but it is not the same file. If the skeleton does not follow the lifter, it is another video.",
    },
    another: "Review another video",
  },
  landing: {
    title: "openspotter: check your lifting form from a video",
    headline: ["Film a set.", "Fix one thing."] as [string, string],
    intro:
      "openspotter checks your squat, deadlift or bench press from a phone video and tells you the main thing to correct. Free, open source, and the video never leaves your device.",
    analyze: "Analyze a video",
    demo: "Example with a real deadlift",
    demoWatch: "Two deadlifts. Watch the hips on the second one.",
    demoNumbers: "The numbers of each rep",
    demoCopy: "Take the result to openGym or Claude",
    demoMeans:
      "Two reps of a longer set. In rep 2 the hips go up first on purpose, to show the fault. The clip was already analyzed on the review page: here nothing is uploaded or analyzed.",
    lifts: "What it checks",
    liftsMeans: "Dashed yellow is a clean rep. White is the fault, circled where it shows.",
    phone: "Where the phone goes",
    limits: "What it cannot do",
    limitGroups: {
      sees: {
        title: "In the picture",
        items: [
          "It follows one person: with someone else in frame it can pick the wrong one.",
          "It does not judge a rep it cannot see well, and it can miss one that is mostly hidden.",
          "It does not see whether your back rounds.",
        ],
      },
      measures: {
        title: "In the numbers",
        items: [
          "In the deadlift and the bench the bar is followed through the wrist, so its path is approximate.",
          "In the bench it compares each rep with the rest of the set: if all of them are short, it does not notice.",
          "It measures in proportion to your body: no centimeters or m/s yet.",
        ],
      },
      expect: {
        title: "Before you start",
        items: [
          "The limits are a draft: no coach has reviewed them yet.",
          "The analysis takes several times the length of the video, and the first time it downloads about 40 MB.",
          "It talks about form. It is not medical advice.",
        ],
      },
    },
    privacy: "Your video stays with you",
    privacyMeans:
      "The browser analyzes the video on your device and the page sends it nowhere: its own policy blocks connections to any other site. No account and no ads.",
    openGym: "With openGym",
    openGymMeans:
      "If you log your training in openGym, keep the main fix as a note on the set: copy it from your result and paste it from the menu of the set.",
    openGymNeeds:
      "An optional exporter writes it for you, and leaves weights and reps as you logged them. Today it needs a computer with Python and an openGym access token.",
    openGymHow: "How to use the exporter",
    plugin: "With Claude",
    pluginMeans:
      "On your phone, copy your result and paste it in Claude. On a computer, the Claude Code plugin analyzes the video there and Claude explains the numbers of each rep. Claude receives the numbers, and pictures only if you ask it to look at them.",
    pluginHow: "Installation guide",
    support: "Support the project",
    supportMeans:
      "openspotter is free and its code is open. A star helps others find it, and the calls of coaches tell us how often it is right.",
    star: "Give it a star",
    watch: "Watch for news",
    contribute: "Contribute",
    judge: "I am a coach: judge clips",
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
    trim: {
      heading: "Deja solo la serie",
      how: "Mueve los extremos de la barra amarilla para dejar afuera lo que no es la serie: con menos video, la espera es más corta. Deja un par de segundos antes de la primera repetición y después de la última.",
      start: "Inicio de la parte a analizar",
      end: "Fin de la parte a analizar",
      kept: (kept, all) => `${kept.toFixed(0)} de ${all.toFixed(0)} s`,
      analyze: "Analizar",
      back: "Elegir otro video",
    },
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
    limitMeans: "Tan cerca del límite que la misma repetición podría pasar o no.",
    state: "Rep.",
    states: { good: "Bien", fix: "A corregir", unsure: "Poco confiable" },
    phases: (lift) => ({
      up: "Subida",
      hold: lift === "bench" ? "En el pecho" : "Arriba",
      down: "Bajada",
    }),
    movement: {
      squat: "Altura de la cadera",
      deadlift: "Altura de la barra",
      bench: "Altura de la barra",
    },
    movementMeans:
      "Altura a lo largo del video. La tabla de abajo tiene los segundos de cada fase.",
    movementHow: "Toca la curva para llevar el video a ese momento.",
    movementGray: "En gris: entre repeticiones, o sin evaluar.",
    measures: {
      names: {
        shallow_depth: "Cadera por debajo de la rodilla",
        torso_lean: "Inclinación del torso en el fondo",
        hips_rise_first: "El pecho bajó",
        bar_drift: "La barra se alejó",
        short_range: "Recorrido de la barra",
        hips_off_bench: "La cadera subió",
      },
      units: {
        deg: (n) => `${n}°`,
        thigh: (n) => `${n}% del muslo`,
        torso: (n) => `${n}% del torso`,
        pct: (n) => `${n}% de lo habitual`,
      },
      against: (name, value, limit) => `${name}: ${value} (límite ${limit}).`,
    },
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
    note: {
      faults: {
        shallow_depth: "la cadera quedó encima de la rodilla",
        torso_lean: "el torso se inclinó en el fondo",
        hips_rise_first: "la cadera subió primero",
        bar_drift: "la barra se alejó de las piernas",
        short_range: "la barra bajó menos que en el resto",
        hips_off_bench: "la cadera se despegó del banco",
      },
      units: { deg: "°", thigh: " muslos", torso: " torsos", pct: "%" },
      fault: (fault, hit, judged, worst, limit, draft) =>
        `${fault} en ${hit} de ${judged} reps (peor ${worst}, límite ${draft ? "borrador " : ""}${limit}).`,
      clean: (judged, all, draft) =>
        `${judged} de ${all} reps juzgadas, sin fallas (límites ${draft ? "borrador" : "revisados"}).`,
      cue: "Clave:",
    },
    copyResult: {
      heading: "Llévatelo",
      openGym: "Copiar la nota para openGym",
      openGymHow:
        "En openGym, abre el menú de la serie, toca Nota y pégala. Si ya tiene una, pégala a continuación.",
      claude: "Copiar para Claude",
      claudeHow:
        "Pégalo en Claude para repasar la serie repetición por repetición. Lleva los números medidos e instrucciones, sin imágenes.",
      copied: "Copiado",
      failed: "Este navegador no dejó copiar. Cópialo desde aquí:",
    },
    saved: {
      heading: "Tus análisis",
      where:
        "Están solo en este navegador, sin los videos. Puede borrarlos: si limpias sus datos, si se queda sin espacio o, en algunos, si pasas días sin abrir esta página.",
      blocked: "Este navegador no deja guardar los análisis.",
      kept: "Guardado en este navegador, sin el video. Lo encuentras en la primera pantalla.",
      refused: "Este navegador no dejó guardar este análisis: lo perderás al cerrar la página.",
      delete: "Borrar",
      confirmDelete: (label) => `¿Borrar este análisis? ${label}`,
      chooseClip: "Elegir su video",
      chooseClipMeans:
        "El video no se guardó. Elígelo otra vez para verlo con el esqueleto encima; no se vuelve a analizar.",
      otherClip: "Ese no es el video de este análisis. Elige el mismo.",
      likelyClip:
        "Dura lo mismo, pero no es el mismo archivo. Si el esqueleto no sigue a la persona, es otro video.",
    },
    another: "Revisar otro video",
  },
  landing: {
    title: "openspotter: revisa tu técnica a partir de un video",
    headline: ["Filma una serie.", "Corrige una cosa."],
    intro:
      "openspotter revisa tu sentadilla, peso muerto o press de banca en un video del celular y te dice lo principal que debes corregir. Gratis, de código abierto, y el video nunca sale de tu dispositivo.",
    analyze: "Analizar un video",
    demo: "Ejemplo con un peso muerto real",
    demoWatch: "Dos repeticiones de peso muerto. Mira la cadera en la segunda.",
    demoNumbers: "Los números de cada repetición",
    demoCopy: "Lleva el resultado a openGym o a Claude",
    demoMeans:
      "Dos repeticiones de una serie más larga. En la rep 2 la cadera sube primero a propósito, para mostrar la falla. El video ya se analizó en la página de revisión: aquí no se sube ni se analiza nada.",
    lifts: "Qué revisa",
    liftsMeans:
      "En amarillo punteado, una repetición limpia. En blanco, la falla, con un círculo donde se nota.",
    phone: "Dónde va el teléfono",
    limits: "Qué no puede hacer",
    limitGroups: {
      sees: {
        title: "En la imagen",
        items: [
          "Sigue a una sola persona: si hay alguien más en cuadro, puede confundirse.",
          "No juzga una repetición que no ve bien, y puede no contar una que quedó muy tapada.",
          "No ve si se te redondea la espalda.",
        ],
      },
      measures: {
        title: "En los números",
        items: [
          "En el peso muerto y la banca sigue la barra a través de la muñeca, así que su recorrido es aproximado.",
          "En la banca compara cada repetición con el resto de la serie: si todas quedan cortas, no lo nota.",
          "Mide en proporción a tu cuerpo: todavía no da centímetros ni m/s.",
        ],
      },
      expect: {
        title: "Antes de empezar",
        items: [
          "Los límites son un borrador: todavía no los revisó ningún coach.",
          "El análisis tarda varias veces lo que dura el video, y la primera vez descarga unos 40 MB.",
          "Habla de técnica. No es un consejo médico.",
        ],
      },
    },
    privacy: "Tu video se queda contigo",
    privacyMeans:
      "El navegador analiza el video en tu dispositivo y la página no lo envía a ningún lado: su propia política bloquea las conexiones a cualquier otro sitio. Sin cuenta y sin anuncios.",
    openGym: "Con openGym",
    openGymMeans:
      "Si registras tus entrenamientos en openGym, guarda la corrección principal como nota de la serie: cópiala de tu resultado y pégala desde el menú de la serie.",
    openGymNeeds:
      "Un exportador opcional la escribe por ti, sin tocar los pesos ni las repeticiones. Hoy requiere una computadora con Python y un token de acceso de openGym.",
    openGymHow: "Cómo usar el exportador",
    plugin: "Con Claude",
    pluginMeans:
      "En el celular, copia tu resultado y pégalo en Claude. En una computadora, el plugin de Claude Code analiza el video ahí mismo y Claude explica los números de cada repetición. Claude recibe los números, y las imágenes solo si le pides que las mire.",
    pluginHow: "Guía de instalación",
    support: "Apoya el proyecto",
    supportMeans:
      "openspotter es gratis y su código es abierto. Una estrella ayuda a que otros lo encuentren, y las decisiones de los coaches nos dicen cuántas veces acierta.",
    star: "Dale una estrella",
    watch: "Seguir las novedades",
    contribute: "Contribuir",
    judge: "Soy coach: juzgar videos",
  },
};

export type Language = "en" | "es";
export const COPY: Record<Language, Copy> = { en, es };

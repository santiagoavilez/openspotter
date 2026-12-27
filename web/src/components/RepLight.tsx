const LIGHTS = {
  clean: "text-hall light-white",
  fault: "text-chalk light-red",
  limit: "bg-plate text-hall",
  unjudged: "border-2 border-dashed border-dust text-dust",
};

export type Light = keyof typeof LIGHTS;

/** A rep's number on the referee's light. The color needs its meaning in words next to it. */
export function RepLight({ light, n }: { light: Light; n: number }) {
  return (
    <span
      className={`flex size-11 shrink-0 items-center justify-center rounded-full font-display text-xl font-bold ${LIGHTS[light]}`}
    >
      {n}
    </span>
  );
}

const LIGHTS = {
  clean: "text-hall light-white",
  fault: "text-chalk light-red",
  limit: "bg-plate text-hall",
  unjudged: "border-2 border-dashed border-dust text-dust",
};

export type Light = keyof typeof LIGHTS;

const SIZES = { small: "size-7 text-sm", large: "size-11 font-display text-xl" };

/** A rep's number on the referee's light. The color needs its meaning in words next to it. */
export function RepLight({
  light,
  n,
  size = "large",
}: {
  light: Light;
  n: number;
  size?: keyof typeof SIZES;
}) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full font-bold ${SIZES[size]} ${LIGHTS[light]}`}
    >
      {n}
    </span>
  );
}

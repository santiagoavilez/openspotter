/** Coaches on a phone pick loose videos; iPhones cannot pick a folder. */
export const TOUCH = window.matchMedia("(pointer: coarse)").matches;

/** The browser's own file dialog. A folder where the browser can pick one, or single files. */
export function ClipPicker({
  folder,
  multiple = true,
  className,
  children,
  onPick,
}: {
  folder: boolean;
  multiple?: boolean;
  className: string;
  children: string;
  onPick: (files: File[]) => void;
}) {
  return (
    <label className={className}>
      {children}
      <input
        type="file"
        multiple={multiple}
        className="sr-only"
        // No `accept`: with video/* Android opens the gallery, which renames the files.
        {...(folder ? { webkitdirectory: "" } : {})}
        onChange={(e) => {
          onPick([...(e.target.files ?? [])]);
          e.target.value = ""; // picking the same folder again must fire too
        }}
      />
    </label>
  );
}

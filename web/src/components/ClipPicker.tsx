/** The browser's own file dialog. A folder where the browser can pick one, or single files. */
export function ClipPicker({
  folder,
  className,
  children,
  onPick,
}: {
  folder: boolean;
  className: string;
  children: string;
  onPick: (files: File[]) => void;
}) {
  return (
    <label className={className}>
      {children}
      <input
        type="file"
        multiple
        className="sr-only"
        {...(folder ? { webkitdirectory: "" } : { accept: "video/*" })}
        onChange={(e) => {
          onPick([...(e.target.files ?? [])]);
          e.target.value = ""; // picking the same folder again must fire too
        }}
      />
    </label>
  );
}

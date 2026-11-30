import Image from "next/image";

/** Official WaschEngel logo (original artwork, transparent background). */
export function Logo({ className = "", priority = false }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/waschengel-logo.webp"
      alt="WaschEngel – Wellness für Ihr Fahrzeug."
      width={1000}
      height={199}
      priority={priority}
      className={`h-auto select-none ${className}`}
      draggable={false}
    />
  );
}

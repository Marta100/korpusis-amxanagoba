import Image from "next/image";
import photo from "@/assets/building.webp";
import front from "@/assets/building-front.webp";

/** Backdrop for a `.hero` box. The last line of the name sits between the photo and a cut-out of the same building, so the roof covers it. */
export function BuildingPhoto({ name: [top, bottom] }: { name: string[] }) {
  const image = { alt: "", sizes: "max(100vw, 138svh)", className: "absolute inset-0 size-full" };
  return (
    <>
      <div className="hero-stage" aria-hidden>
        <Image src={photo} priority {...image} />
        <span className="hero-word"><span>{top}</span>{bottom}</span>
        <Image src={front} priority {...image} />
      </div>
      <div className="hero-shade" aria-hidden />
    </>
  );
}

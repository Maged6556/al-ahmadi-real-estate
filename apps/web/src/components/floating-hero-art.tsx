import Image from "next/image";

export function FloatingHeroArt({ label }: { label: string }) {
  return (
    <div className="hero-art" data-gsap-reveal aria-hidden="true">
      <Image
        src="/al-ahmadi-logo.jpg"
        alt=""
        fill
        priority
        loading="eager"
        sizes="(max-width: 700px) 100vw, 45vw"
        className="hero-visual-logo"
      />
      <div className="hero-art-label">
        <span className="label-dot" />
        <span>{label}</span>
      </div>
    </div>
  );
}

import Image from "next/image";

export default function PersonFace({ name, avatarId, avatarUrl, size }: { name: string; avatarId: number | null; avatarUrl: string | null; size: number }) {
  const src = avatarId ? `/avatars/avatar-${avatarId}.png` : avatarUrl;
  return (
    <span className="relative rounded-full overflow-hidden shrink-0 inline-flex items-center justify-center font-bold" style={{ width: size, height: size, fontSize: size * 0.4, background: "rgba(255,81,0,0.15)", color: "var(--accent-ink)" }}>
      {src ? <Image src={src} alt="" fill sizes={`${size}px`} className="object-cover" /> : name.charAt(0).toUpperCase()}
    </span>
  );
}

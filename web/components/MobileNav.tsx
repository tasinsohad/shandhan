"use client";
import { usePathname } from "next/navigation";
import { useT } from "../lib/i18n";
import { useMembership } from "../lib/membership";
import { Dock } from "./Dock";
import { SearchIcon, BriefcaseIcon, FileTextIcon, InfoIcon } from "./icons";

// Bottom navigation for phones: the same dock as the desktop header, floating
// above the bottom edge where a thumb can reach it. Hidden from md up.
// `onFind` lets the home page switch back to search in place instead of navigating.
export function MobileNav({ onFind, findActive, circularsBadge }: { onFind?: () => void; findActive?: boolean; circularsBadge?: React.ReactNode }) {
  const path = usePathname();
  const { t } = useT();
  const { isPH } = useMembership();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));

  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-3 pb-[max(10px,env(safe-area-inset-bottom))] md:hidden"
    >
      <div className="pointer-events-auto w-full max-w-md rounded-[22px] border border-line bg-surface/95 p-1.5 shadow-pop backdrop-blur">
        <Dock
          fill
          items={([
            onFind
              ? { key: "find", label: t("nav.find"), icon: <SearchIcon size={18} />, onClick: onFind, active: findActive ?? active("/") }
              : { key: "find", label: t("nav.find"), icon: <SearchIcon size={18} />, href: "/", active: active("/") },
            { key: "circ", label: t("nav.circulars"), icon: <BriefcaseIcon size={18} />, href: "/circulars", active: active("/circulars"), badge: circularsBadge },
            { key: "cv", label: t("nav.cv"), icon: <FileTextIcon size={18} />, href: "/cv", active: active("/cv") },
            { key: "about", label: t("nav.about"), icon: <InfoIcon size={18} />, href: "/about", active: active("/about") }
          ]).filter((i) => !(isPH && i.key === "circ"))}
        />
      </div>
    </nav>
  );
}

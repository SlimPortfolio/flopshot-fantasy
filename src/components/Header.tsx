import Link from "next/link";
import { Show } from "@clerk/nextjs";
import { UserMenu } from "@/components/UserMenu";
import { NavLinks } from "@/components/NavLinks";

export function Header() {
  return (
    <header className="keep-light sticky top-0 z-50 border-b border-white/10 bg-black text-white">
      {/* Full width: title pinned left, avatar pinned right, nav fills the middle. */}
      <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-white">
          Flopshot Fantasy
        </Link>
        <Show when="signed-in">
          <div className="flex flex-1 justify-center">
            <NavLinks />
          </div>
          <UserMenu />
        </Show>
      </div>
    </header>
  );
}

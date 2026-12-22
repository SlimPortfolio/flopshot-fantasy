import Link from "next/link";
import { Show, UserButton } from "@clerk/nextjs";
import { NavLinks } from "@/components/NavLinks";

export function Header() {
  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-black text-white">
      {/* Full width: title pinned left, avatar pinned right, nav fills the middle. */}
      <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link href="/" className="text-lg font-semibold tracking-tight text-white">
          Flopshot Fantasy
        </Link>
        <Show when="signed-in">
          <div className="flex flex-1 justify-center">
            <NavLinks />
          </div>
          <UserButton
            appearance={{
              elements: {
                userButtonAvatarBox: {
                  outline: "2px solid rgba(255, 255, 255, 0.3)",
                },
              },
            }}
          />
        </Show>
      </div>
    </header>
  );
}

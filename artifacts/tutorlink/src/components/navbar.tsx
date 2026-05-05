import { Link, useLocation } from "wouter";
import { BookOpen, Menu, ShieldCheck, LogOut, User as UserIcon, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn } from "@/lib/utils";
import { useAuth } from "@/hooks/use-auth";

export function Navbar() {
  const [location, setLocation] = useLocation();
  const { user, openSignIn, signOut } = useAuth();

  const navLinks = [
    { href: "/tutors", label: "Find a Tutor" },
    { href: "/register", label: "Become a Tutor" },
  ];
  if (user?.role === "admin") {
    navLinks.push({ href: "/admin", label: "Moderation" });
  }

  const initials = (user?.name ?? "?")
    .split(/\s+/)
    .map((p: string) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container mx-auto px-4 h-16 flex items-center justify-between">
        <Link href="/" className="flex items-center gap-2 transition-opacity hover:opacity-80">
          <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
            <BookOpen className="h-5 w-5" />
          </div>
          <span className="font-bold text-xl tracking-tight">TutorLink</span>
        </Link>

        {/* Desktop Nav */}
        <nav className="hidden md:flex items-center gap-6">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "text-sm font-medium transition-colors hover:text-primary",
                location === link.href ? "text-primary" : "text-muted-foreground"
              )}
            >
              {link.label}
            </Link>
          ))}
          <div className="h-4 w-px bg-border mx-2" />
          {user ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  className="flex items-center gap-2 rounded-full border pl-2 pr-3 py-1 hover:bg-muted/50 transition"
                  data-testid="user-menu-trigger"
                >
                  <Avatar className="h-7 w-7">
                    <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm font-medium max-w-[120px] truncate">
                    {user.name}
                  </span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="font-semibold">{user.name}</div>
                  <div className="text-xs text-muted-foreground font-normal">
                    {user.phone}
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <div className="px-2 py-1.5 space-y-1 text-xs">
                  <TrustRow label="Phone verified" on={user.phoneVerified} />
                  <TrustRow label="ID verified" on={user.idVerified} />
                  <TrustRow label="School verified" on={user.schoolVerified} />
                </div>
                <DropdownMenuSeparator />
                {user.ownedTutorId != null && (
                  <DropdownMenuItem
                    onClick={() => setLocation(`/tutors/${user.ownedTutorId}`)}
                  >
                    <GraduationCap className="h-4 w-4 mr-2" /> My tutor profile
                  </DropdownMenuItem>
                )}
                {user.role === "admin" && (
                  <DropdownMenuItem onClick={() => setLocation("/admin")}>
                    <ShieldCheck className="h-4 w-4 mr-2" /> Moderation queue
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => signOut()} data-testid="button-sign-out">
                  <LogOut className="h-4 w-4 mr-2" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => openSignIn("default")}
                data-testid="button-sign-in"
              >
                Sign In
              </Button>
              <Button size="sm" asChild>
                <Link href="/register">Get Started</Link>
              </Button>
            </>
          )}
        </nav>

        {/* Mobile Nav */}
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" className="md:hidden">
              <Menu className="h-5 w-5" />
              <span className="sr-only">Toggle menu</span>
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-[80vw] sm:w-[350px]">
            <div className="flex flex-col gap-6 py-6">
              <Link href="/" className="flex items-center gap-2">
                <div className="bg-primary text-primary-foreground p-1.5 rounded-lg">
                  <BookOpen className="h-5 w-5" />
                </div>
                <span className="font-bold text-xl">TutorLink</span>
              </Link>
              <nav className="flex flex-col gap-4">
                {navLinks.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "text-lg font-medium transition-colors hover:text-primary",
                      location === link.href ? "text-primary" : "text-muted-foreground"
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </nav>
              <div className="flex flex-col gap-2 mt-4 pt-4 border-t">
                {user ? (
                  <>
                    <div className="text-sm">
                      Signed in as <span className="font-semibold">{user.name}</span>
                    </div>
                    <Button variant="outline" className="w-full justify-start" onClick={() => signOut()}>
                      <LogOut className="h-4 w-4 mr-2" /> Sign out
                    </Button>
                  </>
                ) : (
                  <>
                    <Button
                      variant="outline"
                      className="w-full justify-start"
                      onClick={() => openSignIn("default")}
                    >
                      <UserIcon className="h-4 w-4 mr-2" /> Sign in
                    </Button>
                    <Button className="w-full justify-start" asChild>
                      <Link href="/register">Get Started</Link>
                    </Button>
                  </>
                )}
              </div>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </header>
  );
}

function TrustRow({ label, on }: { label: string; on: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span
        className={cn(
          "font-semibold",
          on ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground/70",
        )}
      >
        {on ? "Yes" : "—"}
      </span>
    </div>
  );
}

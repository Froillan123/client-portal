import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BookOpen,
  ChevronDown,
  CreditCard,
  LifeBuoy,
  LogOut,
  Settings,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useAuth } from "@/context/AuthContext";

function getInitials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AccountDropdown() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "q") {
        e.preventDefault();
        logout();
        navigate("/login");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [logout, navigate]);

  if (!user) return null;

  const go = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  const handleLogout = () => {
    setMobileOpen(false);
    logout();
    navigate("/login");
  };

  return (
    <>
      {/* Desktop Dropdown */}
      <div className="hidden md:block">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2.5 border border-border bg-background px-2.5 py-1.5 text-left hover:bg-muted focus:outline-none cursor-pointer"
            >
              <Avatar className="h-7 w-7">
                <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="hidden lg:block leading-tight">
                <div className="text-xs font-medium">{user.name}</div>
                <div className="text-[11px] text-muted-foreground">{user.email}</div>
              </div>
              <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-60">
            <div className="flex items-center gap-2.5 px-2.5 py-2 border-b border-border mb-1">
              <Avatar className="h-8 w-8">
                <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-muted-foreground">{user.email}</p>
              </div>
            </div>

            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => go("/settings")}>
                <UserIcon className="h-4 w-4" />
                <span>Profile</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("/billing")}>
                <CreditCard className="h-4 w-4" />
                <span>Billing</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("/settings")}>
                <Settings className="h-4 w-4" />
                <span>Settings</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => go("/team")}>
                <Users className="h-4 w-4" />
                <span>Team</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("/team?invite=1")}>
                <UserPlus className="h-4 w-4" />
                <span>Invite Members</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuGroup>
              <DropdownMenuItem onSelect={() => go("/support")}>
                <LifeBuoy className="h-4 w-4" />
                <span>Support</span>
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => go("/docs")}>
                <BookOpen className="h-4 w-4" />
                <span>Documentation</span>
              </DropdownMenuItem>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              onSelect={handleLogout}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="h-4 w-4" />
              <span>Log out</span>
              <DropdownMenuShortcut>⌘Q</DropdownMenuShortcut>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Mobile Full-Width Sheet Trigger */}
      <div className="md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          aria-label="Account menu"
          className="flex items-center gap-2 border border-border bg-background p-1.5 hover:bg-muted cursor-pointer"
        >
          <Avatar className="h-7 w-7">
            <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
          </Avatar>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </button>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/50">
            <div className="w-full border-t border-border bg-background">
              <div className="flex items-center justify-between border-b border-border px-4 py-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar className="h-9 w-9">
                    <AvatarFallback>{getInitials(user.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{user.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="divide-y divide-border text-sm">
                <div className="py-1">
                  <button type="button" onClick={() => go("/settings")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <UserIcon className="h-4 w-4" /> Profile
                  </button>
                  <button type="button" onClick={() => go("/billing")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <CreditCard className="h-4 w-4" /> Billing
                  </button>
                  <button type="button" onClick={() => go("/settings")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <Settings className="h-4 w-4" /> Settings
                  </button>
                </div>

                <div className="py-1">
                  <button type="button" onClick={() => go("/team")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <Users className="h-4 w-4" /> Team
                  </button>
                  <button type="button" onClick={() => go("/team?invite=1")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <UserPlus className="h-4 w-4" /> Invite Members
                  </button>
                </div>

                <div className="py-1">
                  <button type="button" onClick={() => go("/support")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <LifeBuoy className="h-4 w-4" /> Support
                  </button>
                  <button type="button" onClick={() => go("/docs")} className="flex w-full items-center gap-3 px-4 py-3 hover:bg-muted">
                    <BookOpen className="h-4 w-4" /> Documentation
                  </button>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center justify-between px-4 py-3 text-destructive hover:bg-muted"
                  >
                    <span className="flex items-center gap-3">
                      <LogOut className="h-4 w-4" /> Log out
                    </span>
                    <span className="text-xs text-muted-foreground">⌘Q</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}

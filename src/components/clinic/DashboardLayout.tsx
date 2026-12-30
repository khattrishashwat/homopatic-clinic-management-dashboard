import { useState, useEffect, useRef } from "react";
import { Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  LayoutDashboard, Calendar, Clock, Users, FileText, FolderHeart, Folder,
  CreditCard, Package, ShoppingCart, Bell, BookOpen, Settings, Star,
  Menu, X, Search, Moon, Sun, ChevronLeft, LogOut, User, HelpCircle, Bot, Tag, MessageSquare, Stethoscope
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { appointmentsApi, patientsApi } from "@/services/adminApi";

const navItems = [
    { title: "Dashboard", to: "/", icon: LayoutDashboard },
    { title: "OPD Queue", to: "/opd", icon: Stethoscope },
    { title: "Appointments", to: "/appointments", icon: Calendar },
    { title: "Slots", to: "/slots", icon: Clock },
    { title: "Patients", to: "/patients", icon: Users },
    { title: "Prescriptions", to: "/prescriptions", icon: FileText },
    { title: "Medical Records", to: "/medical-records", icon: FolderHeart },
    { title: "Payments", to: "/payments", icon: CreditCard },
    { title: "Products", to: "/products", icon: Package },
    { title: "Coupons", to: "/coupons", icon: Tag },
    { title: "Orders", to: "/orders", icon: ShoppingCart },
    { title: "Notifications", to: "/notifications", icon: Bell },
    { title: "Inquiries", to: "/inquiries", icon: MessageSquare },
    { title: "Blogs", to: "/blogs", icon: BookOpen },
    { title: "Categories", to: "/categories", icon: Folder },
    { title: "Reviews", to: "/reviews", icon: Star },
    { title: "FAQs", to: "/faqs", icon: HelpCircle },
    { title: "Chatbot Q&A", to: "/chatbot", icon: Bot },
    { title: "Settings", to: "/settings", icon: Settings },
];

export function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [user, setUser] = useState<{ name?: string; email?: string }>({});
  const [globalSearch, setGlobalSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const currentPath = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(globalSearch.trim()), 250);
    return () => clearTimeout(timer);
  }, [globalSearch]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const searchQuery = useQuery({
    queryKey: ["global-search", debouncedSearch],
    enabled: debouncedSearch.length >= 2,
    queryFn: async () => {
      const [patientsRes, apptsRes] = await Promise.all([
        patientsApi.list({ search: debouncedSearch, limit: 4 }).catch(() => ({ data: [] })),
        appointmentsApi.list({ search: debouncedSearch, limit: 4 }).catch(() => ({ data: [] })),
      ]);
      return {
        patients: patientsRes.data || [],
        appointments: apptsRes.data || [],
      };
    },
  });

  useEffect(() => {
    if (typeof window !== "undefined") {
      const userData = JSON.parse(localStorage.getItem("user") || "{}") as { name?: string; email?: string };
      setUser(userData);
    }
  }, []);

  const toggleDarkMode = () => {
    const newDarkMode = !darkMode;
    setDarkMode(newDarkMode);
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", newDarkMode);
    }
  };

  const isActive = (path: string) => {
    if (path === "/") return currentPath === "/";
    return currentPath.startsWith(path);
  };

  const logout = () => {
    if (typeof window !== "undefined") {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
    }
    navigate({ to: "/login" });
  };

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm lg:hidden"
            onClick={() => setMobileOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 flex flex-col border-r border-sidebar-border bg-sidebar transition-all duration-300
          lg:relative lg:z-auto
          ${sidebarOpen ? "w-64" : "w-[70px]"}
          ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}
        `}
      >
        {/* Logo */}
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          {sidebarOpen && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground font-bold text-xs">
                MD&apos;s
              </div>
              <div>
                <h1 className="text-sm font-bold text-sidebar-foreground">MD&apos;s Homoeopathy</h1>
                <p className="text-[10px] text-muted-foreground">Clinic Management</p>
              </div>
            </motion.div>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:flex text-sidebar-foreground hover:bg-sidebar-accent"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            <ChevronLeft className={`h-4 w-4 transition-transform ${!sidebarOpen ? "rotate-180" : ""}`} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden text-sidebar-foreground"
            onClick={() => setMobileOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const active = isActive(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`
                  group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200
                  ${active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground"
                  }
                  ${!sidebarOpen ? "justify-center px-2" : ""}
                `}
              >
                <item.icon className={`h-[18px] w-[18px] shrink-0 ${active ? "text-primary" : ""}`} />
                {sidebarOpen && <span>{item.title}</span>}
              </Link>
            );
          })}
        </nav>

        {/* Bottom */}
        <div className="border-t border-sidebar-border p-3">
          {sidebarOpen ? (
            <div className="flex items-center gap-3 rounded-xl bg-sidebar-accent/50 px-3 py-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="h-4 w-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-sidebar-foreground truncate">{user.name || "Admin"}</p>
                <p className="text-[10px] text-muted-foreground truncate">{user.email || "admin"}</p>
              </div>
              <LogOut onClick={logout} className="h-4 w-4 text-muted-foreground cursor-pointer hover:text-destructive transition-colors" />
            </div>
          ) : (
            <div className="flex justify-center">
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                <User className="h-4 w-4" />
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main */}
      <div className="flex flex-1 flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="flex h-16 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div ref={searchRef} className="relative hidden sm:block">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search patients, appointments..."
                className="w-72 pl-9 pr-8 bg-muted/50 border-0 focus-visible:ring-1 focus-visible:ring-primary/30"
                value={globalSearch}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => {
                  setGlobalSearch(e.target.value);
                  setSearchFocused(true);
                }}
              />
              {globalSearch && (
                <button
                  type="button"
                  onClick={() => setGlobalSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              {searchFocused && debouncedSearch.length >= 2 && (
                <div className="absolute left-0 top-full mt-1.5 w-96 rounded-xl border bg-popover p-2 shadow-lg z-50 max-h-80 overflow-y-auto space-y-2">
                  {searchQuery.isFetching ? (
                    <p className="px-3 py-2 text-xs text-muted-foreground">Searching...</p>
                  ) : (
                    <>
                      {(searchQuery.data?.patients || []).length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Patients
                          </p>
                          {(searchQuery.data?.patients || []).map((p) => (
                            <button
                              key={p._id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate({ to: "/patients" });
                              }}
                              className="w-full text-left flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-muted transition-colors"
                            >
                              <div>
                                <p className="font-medium text-foreground">{p.name}</p>
                                <p className="text-[11px] text-muted-foreground">{p.phone}</p>
                              </div>
                              <span className="font-mono text-[10px] text-primary">{p.patientId}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {(searchQuery.data?.appointments || []).length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            Appointments
                          </p>
                          {(searchQuery.data?.appointments || []).map((a) => (
                            <button
                              key={a._id}
                              type="button"
                              onClick={() => {
                                setSearchFocused(false);
                                navigate({ to: "/appointments" });
                              }}
                              className="w-full text-left flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs hover:bg-muted transition-colors"
                            >
                              <div>
                                <p className="font-medium text-foreground">{a.patientName}</p>
                                <p className="text-[11px] text-muted-foreground">{a.concern || "Consultation"}</p>
                              </div>
                              <span className="text-[10px] capitalize text-muted-foreground">{a.status}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {(searchQuery.data?.patients || []).length === 0 &&
                        (searchQuery.data?.appointments || []).length === 0 && (
                          <p className="px-3 py-2 text-xs text-muted-foreground">No matching patients or appointments.</p>
                        )}
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" className="relative" onClick={toggleDarkMode}>
              {darkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

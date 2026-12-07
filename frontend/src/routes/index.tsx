import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { configApi } from "@/lib/messmate/api";
import { motion, Variants } from "framer-motion";
import {
  UtensilsCrossed,
  ChevronRight,
  QrCode,
  ShieldCheck,
  Clock,
  Wallet,
  ArrowRight,
  CheckCircle2,
  Users,
  Sun,
  Utensils,
  Moon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ThemeToggle } from "@/components/messmate/ThemeToggle";
import { Badge } from "@/components/ui/badge";
import { getActiveMeal, formatTime12h } from "@/lib/messmate/dateHelpers";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  loader: async () => {
    try {
      const [windows, brand] = await Promise.all([
        configApi.listWindows(),
        configApi.getBrandConfig(),
      ]);
      return { windows, brand };
    } catch (e) {
      return { windows: [], brand: null };
    }
  },
  head: ({ loaderData }) => {
    const fallbackDesc = "Best mess in Pune, Serving delicious and hygienic food to students.";
    const desc = loaderData?.brand 
      ? `Serving delicious and hygienic food to students. ${loaderData.brand.address?.replace(/\n/g, ', ')} ${loaderData.brand.contactNumber} ${loaderData.brand.openingHours}`
      : fallbackDesc;

    return {
      meta: [
        { title: "Mom's Kitchen - Best Mess in Pune" },
        {
          name: "description",
          content: desc,
        },
      ],
    };
  },
  component: LandingPage,
});

function LandingPage() {
  const { windows, brand: serverBrand } = Route.useLoaderData();

  const windowsQ = useQuery({
    queryKey: ["windows"],
    queryFn: () => configApi.listWindows(),
    initialData: windows,
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const brandQ = useQuery({
    queryKey: ["brandConfig"],
    queryFn: () => configApi.getBrandConfig(),
    initialData: serverBrand || undefined,
    staleTime: 1000 * 60 * 60, // 1 hour
  });

  const activeMeal = windowsQ.data ? getActiveMeal(windowsQ.data) : null;
  const brand = brandQ.data || serverBrand || {
    contactNumber: "+91 98765 43210",
    address: "123 Campus Road, Near Engineering Block,\nPune, Maharashtra 411001",
    openingHours: "Mon-Sun: 8:00 AM - 11:30 PM",
    facebookUrl: "#",
    instagramUrl: "#"
  };

  const staggerContainer: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: {
        staggerChildren: 0.12,
      },
    },
  };

  const fadeInUp: Variants = {
    hidden: { opacity: 0, y: 40 },
    show: { 
      opacity: 1, 
      y: 0,
      transition: { duration: 0.7, ease: "easeOut" }
    },
  };

  const fadeInLeft: Variants = {
    hidden: { opacity: 0, x: -40 },
    show: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.7, ease: "easeOut" }
    },
  };

  const fadeInRight: Variants = {
    hidden: { opacity: 0, x: 40 },
    show: { 
      opacity: 1, 
      x: 0,
      transition: { duration: 0.7, ease: "easeOut" }
    },
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Navbar */}
      <nav className="fixed top-0 z-50 w-full border-b border-border/40 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <img
              src="/apple-touch-icon.png"
              alt="Mom's Kitchen Logo"
              className="h-10 w-10 rounded-full border border-primary/20 object-cover shadow-lg shadow-primary/10 bg-primary/5"
            />
            <span className="font-display text-xl font-bold tracking-tight">Mom's Kitchen</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-6">
              <a
                href="#about"
                className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
              >
                About Us
              </a>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
              >
                How to Join
              </a>
              <a
                href="#menu"
                className="text-sm font-medium text-muted-foreground hover:text-primary transition-colors"
              >
                Today's Menu
              </a>
              <ThemeToggle />
              <Link to="/login">
                <Button variant="ghost" className="text-sm font-medium">
                  Student Login
                </Button>
              </Link>
              <Link to="/register">
                <Button className="rounded-full px-6 shadow-lg shadow-primary/20">
                  Register Now
                </Button>
              </Link>
            </div>
            <div className="md:hidden flex items-center gap-2">
              <ThemeToggle />
              <Link to="/login">
                <Button size="sm" variant="ghost" className="text-sm font-bold text-primary">
                  Sign In
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden pt-32 pb-20 lg:pt-48 lg:pb-32">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <motion.div
              variants={staggerContainer}
              initial="hidden"
              animate="show"
              className="grid lg:grid-cols-2 gap-12 items-center"
            >
              <div className="space-y-8">
                <motion.div variants={fadeInUp} className="inline-flex items-center rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm font-medium text-primary">
                  <Badge variant="secondary" className="mr-2 bg-primary text-primary-foreground">
                    STATUS
                  </Badge>
                  <span>
                    {activeMeal
                      ? `Kitchen is currently serving ${activeMeal}!`
                      : "Kitchen is closed now. See timings below."}
                  </span>
                </motion.div>
                <motion.h1 variants={fadeInUp} className="font-display text-5xl font-extrabold tracking-tight sm:text-7xl">
                  Healthy meals for a <br />
                  <span className="text-primary">Better Life.</span>
                </motion.h1>
                <motion.p variants={fadeInUp} className="max-w-lg text-lg text-muted-foreground sm:text-xl">
                  Welcome to <span className="font-bold">Mom's Kitchen</span>. Enjoy nutritious,
                  hygienic, and delicious meals served daily.
                </motion.p>
                <motion.div variants={fadeInUp} className="flex flex-col sm:flex-row gap-4 pt-4">
                  <Link to="/register">
                    <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Button
                        size="lg"
                        className="h-14 w-full sm:w-auto rounded-full px-8 text-lg shadow-xl shadow-primary/25"
                      >
                        Register as Member <ArrowRight className="ml-2 h-5 w-5" />
                      </Button>
                    </motion.div>
                  </Link>
                  <a href="#menu">
                    <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                      <Button
                        size="lg"
                        variant="outline"
                        className="h-14 w-full sm:w-auto rounded-full px-8 text-lg border-2 group transition-all hover:bg-primary/5"
                      >
                        <Clock className="mr-2 h-5 w-5 text-primary transition-transform group-hover:rotate-12" />
                        View Meal Timings
                      </Button>
                    </motion.div>
                  </a>
                </motion.div>
                <motion.div variants={fadeInUp} className="flex items-center gap-6 pt-4 text-muted-foreground border-t border-border mt-8">
                  <div className="flex flex-col">
                    <span className="text-foreground font-bold text-2xl">500+</span>
                    <span className="text-xs uppercase tracking-wider">Active Students</span>
                  </div>
                  <div className="h-10 w-px bg-border" />
                  <div className="flex flex-col">
                    <span className="text-foreground font-bold text-2xl">100%</span>
                    <span className="text-xs uppercase tracking-wider">Hygienic</span>
                  </div>
                  <div className="h-10 w-px bg-border" />
                  <div className="flex flex-col">
                    <span className="text-foreground font-bold text-2xl">Fresh</span>
                    <span className="text-xs uppercase tracking-wider">Daily Preparation</span>
                  </div>
                </motion.div>
              </div>

              <motion.div
                variants={fadeInRight}
                className="relative"
              >
                <div className="absolute -inset-4 bg-primary/10 rounded-[3rem] blur-3xl" />
                <motion.div 
                  whileHover={{ y: -5, boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.25)" }}
                  className="relative aspect-square overflow-hidden rounded-[2.5rem] border-8 border-background shadow-2xl shadow-primary/30 transition-shadow duration-300"
                >
                  <img
                    src="/images/hero_thali.webp"
                    decoding="async"
                    alt="Delicious Indian Thali"
                    className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                  <div className="absolute bottom-8 left-8 right-8 flex items-center justify-between rounded-2xl bg-white/10 backdrop-blur-md p-4 border border-white/20">
                    <div className="flex items-center gap-3 text-white">
                      <Clock className="h-6 w-6 text-primary" />
                      <div>
                        <div className="text-xs uppercase tracking-wider opacity-70">Next Meal</div>
                        <div className="text-sm font-bold">Dinner at 08:00 PM</div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </motion.div>
            </motion.div>
          </div>
        </section>

        {/* About Section */}
        <section id="about" className="py-24 bg-muted/30">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          >
            <div className="grid lg:grid-cols-2 gap-16 items-center">
              <motion.div variants={fadeInLeft} className="space-y-6">
                <h2 className="text-primary font-bold uppercase tracking-widest text-sm">
                  About Our Mess
                </h2>
                <h3 className="text-4xl font-extrabold tracking-tight">
                  Your health is our priority.
                </h3>
                <p className="text-muted-foreground text-lg">
                  Mom's Kitchen is dedicated to providing students with high-quality, balanced meals
                  that feel like home. We use fresh ingredients, maintain strict hygiene standards,
                  and plan our menus to ensure you have the energy needed for your academic success.
                </p>
                <ul className="space-y-4">
                  {[
                    "Standardized nutritional balance",
                    "Pure filtered water for cooking",
                    "Transparent member management",
                    "Regular quality inspections",
                  ].map((text, i) => (
                    <li key={i} className="flex items-center gap-3 font-medium">
                      <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                      {text}
                    </li>
                  ))}
                </ul>
              </motion.div>
              <motion.div variants={fadeInRight} className="relative">
                <div className="absolute -inset-4 bg-primary/5 rounded-[3rem] blur-2xl" />
                <div className="grid grid-cols-2 gap-4 sm:gap-6 relative">
                  <div className="space-y-4 sm:space-y-6">
                    <motion.div
                      whileHover={{ y: -5 }}
                      className="overflow-hidden rounded-[2rem] shadow-xl border-4 border-background"
                    >
                      <img
                        src="/images/moms_special_thali.webp"
                        loading="lazy"
                        decoding="async"
                        className="aspect-[4/5] w-full object-cover"
                        alt="Delicious Thali"
                      />
                    </motion.div>
                    <motion.div
                      whileHover={{ y: -5 }}
                      className="overflow-hidden rounded-[2rem] shadow-lg border-4 border-background"
                    >
                      <img
                        src="/images/mess_kitchen.webp"
                        loading="lazy"
                        decoding="async"
                        className="aspect-square w-full object-cover"
                        alt="Our Kitchen"
                      />
                    </motion.div>
                  </div>
                  <div className="pt-8 sm:pt-12 space-y-4 sm:space-y-6">
                    <motion.div
                      whileHover={{ y: -5 }}
                      className="overflow-hidden rounded-[2rem] shadow-xl border-4 border-background"
                    >
                      <img
                        src="/images/moms_fresh_cooking.webp"
                        loading="lazy"
                        decoding="async"
                        className="aspect-[3/4] w-full object-cover"
                        alt="Fresh Cooking"
                      />
                    </motion.div>
                    <div className="aspect-square rounded-[2rem] bg-primary/10 flex items-center justify-center p-6 text-center border-4 border-background">
                      <div className="space-y-1">
                        <div className="text-2xl font-bold text-primary">100%</div>
                        <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
                          Quality
                          <br />
                          Assurance
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </section>

        {/* How it Works */}
        <section id="how-it-works" className="py-24">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center space-y-16"
          >
            <motion.div variants={fadeInUp} className="space-y-4">
              <h2 className="text-primary font-bold uppercase tracking-widest text-sm">
                Onboarding
              </h2>
              <h3 className="text-4xl font-extrabold tracking-tight">How to join the mess?</h3>
            </motion.div>
            <motion.div variants={staggerContainer} className="grid md:grid-cols-3 gap-12 relative">
              <div className="hidden md:block absolute top-12 left-1/4 right-1/4 h-px border-t-2 border-dashed border-border" />
              {[
                {
                  step: "01",
                  title: "Register Online",
                  desc: "Fill your details on this website to create your student account.",
                },
                {
                  step: "02",
                  title: "Verify & Pay",
                  desc: "Visit the mess office to verify your ID and pay your monthly subscription.",
                },
                {
                  step: "03",
                  title: "Start Dining",
                  desc: "Get your digital QR code and enjoy your meals instantly!",
                },
              ].map((s, i) => (
                <motion.div key={i} variants={fadeInUp} className="relative space-y-4 group">
                  <motion.div 
                    whileHover={{ scale: 1.1, boxShadow: "0 0 20px rgba(var(--primary), 0.4)" }}
                    className="h-24 w-24 rounded-full bg-background border-4 border-primary text-primary text-3xl font-bold flex items-center justify-center mx-auto shadow-xl relative z-10 transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                  >
                    {s.step}
                  </motion.div>
                  <h4 className="text-xl font-bold">{s.title}</h4>
                  <p className="text-muted-foreground">{s.desc}</p>
                </motion.div>
              ))}
            </motion.div>
            <motion.div variants={fadeInUp}>
              <Link to="/register">
                <motion.div whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }} className="inline-block">
                  <Button size="lg" className="rounded-full px-12">
                    Register as a New Member
                  </Button>
                </motion.div>
              </Link>
            </motion.div>
          </motion.div>
        </section>

        {/* Menu Section */}
        <section id="menu" className="py-24 bg-muted/30">
          <motion.div 
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-100px" }}
            className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          >
            <div className="rounded-[2rem] sm:rounded-[3rem] bg-card p-8 sm:p-16 overflow-hidden relative border shadow-xl">
              {/* Decorative Background Blobs */}
              <div className="absolute -top-24 -right-24 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />
              <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-primary/5 rounded-full blur-3xl" />

              <div className="grid lg:grid-cols-2 gap-12 lg:gap-16 items-center relative z-10">
                <motion.div variants={fadeInLeft} className="space-y-8">
                  <div className="space-y-4">
                    <h2 className="text-primary font-bold uppercase tracking-widest text-xs sm:text-sm">
                      Meal Times
                    </h2>
                    <h3 className="text-3xl sm:text-5xl font-extrabold tracking-tight">
                      Daily Dining Schedule
                    </h3>
                    <p className="text-muted-foreground text-base sm:text-lg max-w-md">
                      Punctuality ensures fresh food for everyone. Please visit the mess during the
                      following windows.
                    </p>
                  </div>
                  <div className="space-y-4">
                    {[
                      {
                        meal: "Breakfast",
                        label: "Breakfast",
                        menu: "Nutritious start with milk, sprouts, and main dish.",
                        icon: <Sun className="h-20 w-20" />,
                        smallIcon: <Sun className="h-7 w-7" />,
                        defaultTime: "08:00 AM - 09:30 AM",
                      },
                      {
                        meal: "Lunch",
                        label: "Lunch",
                        menu: "Full thali with seasonal veg, dal, rice, and roti.",
                        icon: <Utensils className="h-20 w-20" />,
                        smallIcon: <Utensils className="h-7 w-7" />,
                        defaultTime: "12:30 PM - 02:30 PM",
                      },
                      {
                        meal: "Dinner",
                        label: "Dinner",
                        menu: "Light and healthy dinner to end your day right.",
                        icon: <Moon className="h-20 w-20" />,
                        smallIcon: <Moon className="h-7 w-7" />,
                        defaultTime: "08:00 PM - 09:30 PM",
                      },
                    ].map((m, i) => {
                      const w = windowsQ.data?.find((x) => x.meal === m.meal);
                      const displayTime = w
                        ? `${formatTime12h(w.startTime)} - ${formatTime12h(w.endTime)}`
                        : m.defaultTime;
                      const isLive = activeMeal === m.meal;

                      return (
                        <motion.div
                          key={i}
                          variants={fadeInUp}
                          whileHover={{ y: -4, scale: 1.01, boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)" }}
                          className={cn(
                            "group relative rounded-2xl border transition-all overflow-hidden p-6",
                            isLive
                              ? "bg-primary/5 border-primary/30 shadow-glow"
                              : "bg-muted/30 border-border/50 hover:bg-muted/50",
                          )}
                        >
                          <div className="flex flex-col sm:flex-row gap-6 items-start relative z-10">
                            <div
                              className={cn(
                                "flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-sm border transition-transform group-hover:scale-110",
                                isLive
                                  ? "bg-primary text-primary-foreground border-primary"
                                  : "bg-primary/10 text-primary border-primary/20",
                              )}
                            >
                              {m.smallIcon}
                            </div>
                            <div className="flex-1 space-y-2">
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3">
                                  <span className="text-2xl font-bold tracking-tight">
                                    {m.label}
                                  </span>
                                  {isLive && (
                                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-success/20 text-success text-[10px] font-bold uppercase tracking-wider animate-pulse">
                                      <span className="h-1.5 w-1.5 rounded-full bg-success" />
                                      Live Now
                                    </span>
                                  )}
                                </div>
                                <span
                                  className={cn(
                                    "inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border",
                                    isLive
                                      ? "bg-primary text-primary-foreground border-primary"
                                      : "bg-primary/10 text-primary border-primary/20",
                                  )}
                                >
                                  {displayTime}
                                </span>
                              </div>
                              <p className="text-muted-foreground text-base leading-relaxed max-w-md">
                                {m.menu}
                              </p>
                            </div>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
                <motion.div variants={fadeInRight} className="relative">
                  <div className="absolute -inset-10 bg-primary/20 rounded-full blur-[100px]" />
                  <Card className="relative overflow-hidden border-border bg-background shadow-2xl p-0">
                    <div className="p-8 space-y-6">
                      <div className="flex justify-between items-center">
                        <span className="text-2xl font-bold">Important Note</span>
                        <Badge variant="outline" className="border-amber-500 text-amber-500">
                          Notice
                        </Badge>
                      </div>
                      <div className="space-y-4 text-muted-foreground text-sm leading-relaxed">
                        <p>• Digital QR code is mandatory for every meal.</p>
                        <p>• Membership must be renewed before the 1st of every month.</p>
                        <p>• No food items are allowed to be taken outside the mess hall.</p>
                      </div>
                      <Link to="/login">
                        <Button className="w-full h-12 rounded-xl">Student Login</Button>
                      </Link>
                    </div>
                  </Card>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="bg-muted/50 border-t border-border pt-16 pb-8">
        <motion.div 
          variants={staggerContainer}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true }}
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
        >
          <motion.div variants={fadeInUp} className="grid grid-cols-1 md:grid-cols-3 gap-12 mb-16">
            {/* Brand & Tagline */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <img
                  src="/apple-touch-icon.png"
                  alt="Mom's Kitchen Logo"
                  className="h-10 w-10 rounded-full border border-primary/20 object-cover shadow-md bg-primary/5"
                />
                <span className="font-display text-2xl font-bold tracking-tight text-primary">Mom's Kitchen</span>
              </div>
              <p className="text-muted-foreground text-sm leading-relaxed max-w-xs">
                Healthy, home-style meals for students. We prioritize your health, hygiene, and taste so you can focus on your studies.
              </p>
              <div className="flex items-center gap-4 pt-2">
                {brand.facebookUrl && (
                  <a href={brand.facebookUrl} target="_blank" rel="noopener noreferrer" className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
                    <span className="sr-only">Facebook</span>
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path fillRule="evenodd" d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" clipRule="evenodd" />
                    </svg>
                  </a>
                )}
                {brand.instagramUrl && (
                  <a href={brand.instagramUrl} target="_blank" rel="noopener noreferrer" className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
                    <span className="sr-only">Instagram</span>
                    <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                      <path fillRule="evenodd" d="M12.315 2c2.43 0 2.784.013 3.808.06 1.064.049 1.791.218 2.427.465a4.902 4.902 0 011.772 1.153 4.902 4.902 0 011.153 1.772c.247.636.416 1.363.465 2.427.048 1.067.06 1.407.06 4.123v.08c0 2.643-.012 2.987-.06 4.043-.049 1.064-.218 1.791-.465 2.427a4.902 4.902 0 01-1.153 1.772 4.902 4.902 0 01-1.772 1.153c-.636.247-1.363.416-2.427.465-1.067.048-1.407.06-4.123.06h-.08c-2.643 0-2.987-.012-4.043-.06-1.064-.049-1.791-.218-2.427-.465a4.902 4.902 0 01-1.772-1.153 4.902 4.902 0 01-1.153-1.772c-.247-.636-.416-1.363-.465-2.427-.047-1.024-.06-1.379-.06-3.808v-.63c0-2.43.013-2.784.06-3.808.049-1.064.218-1.791.465-2.427a4.902 4.902 0 011.153-1.772A4.902 4.902 0 015.45 2.525c.636-.247 1.363-.416 2.427-.465C8.901 2.013 9.256 2 11.685 2h.63zm-.081 1.802h-.468c-2.456 0-2.784.011-3.807.058-.975.045-1.504.207-1.857.344-.467.182-.8.398-1.15.748-.35.35-.566.683-.748 1.15-.137.353-.3.882-.344 1.857-.047 1.023-.058 1.351-.058 3.807v.468c0 2.456.011 2.784.058 3.807.045.975.207 1.504.344 1.857.182.466.399.8.748 1.15.35.35.683.566 1.15.748.353.137.882.3 1.857.344 1.054.048 1.37.058 4.041.058h.08c2.597 0 2.917-.01 3.96-.058.976-.045 1.505-.207 1.858-.344.466-.182.8-.398 1.15-.748.35-.35.566-.683.748-1.15.137-.353.3-.882.344-1.857.048-1.055.058-1.37.058-4.041v-.08c0-2.597-.01-2.917-.058-3.96-.045-.976-.207-1.505-.344-1.858a3.097 3.097 0 00-.748-1.15 3.098 3.098 0 00-1.15-.748c-.353-.137-.882-.3-1.857-.344-1.023-.047-1.351-.058-3.807-.058zM12 6.865a5.135 5.135 0 110 10.27 5.135 5.135 0 010-10.27zm0 1.802a3.333 3.333 0 100 6.666 3.333 3.333 0 000-6.666zm5.338-3.205a1.2 1.2 0 110 2.4 1.2 1.2 0 010-2.4z" clipRule="evenodd" />
                    </svg>
                  </a>
                )}
              </div>
            </div>

            {/* Contact & Address */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold uppercase tracking-widest text-primary">Contact Us</h4>
              <ul className="space-y-3 text-sm text-muted-foreground">
                <li className="flex gap-3">
                  <div className="h-5 w-5 shrink-0 text-primary mt-0.5">
                    <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                    </svg>
                  </div>
                  <span className="whitespace-pre-line">{brand.address}</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-5 w-5 shrink-0 text-primary">
                    <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-2.896-1.596-5.25-3.95-6.847-6.847l1.293-.97c.362-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z" />
                    </svg>
                  </div>
                  <span>{brand.contactNumber}</span>
                </li>
                <li className="flex items-center gap-3">
                  <div className="h-5 w-5 shrink-0 text-primary">
                    <svg fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span>{brand.openingHours}</span>
                </li>
              </ul>
            </div>

            {/* Quick Links */}
            <div className="space-y-4">
              <h4 className="text-sm font-bold uppercase tracking-widest text-primary">Quick Links</h4>
              <ul className="space-y-2 text-sm text-muted-foreground flex flex-col items-start">
                <li><a href="#about" className="hover:text-primary transition-colors">About Us</a></li>
                <li><a href="#how-it-works" className="hover:text-primary transition-colors">How it Works</a></li>
                <li><a href="#menu" className="hover:text-primary transition-colors">Today's Menu</a></li>
                <li><Link to="/login" className="hover:text-primary transition-colors">Student Login</Link></li>
                <li><Link to="/register" className="hover:text-primary transition-colors">Register as Member</Link></li>
              </ul>
            </div>
          </motion.div>

          {/* Bottom Bar */}
          <motion.div variants={fadeInUp} className="border-t border-border pt-8 flex flex-col md:flex-row justify-between items-center gap-4">
            <p className="text-muted-foreground text-sm text-center md:text-left">
              © {new Date().getFullYear()} Official Mom's Kitchen. Served with care.
            </p>
            <div className="flex items-center gap-6 text-sm text-muted-foreground">
              <Link to="/privacy" className="hover:text-primary transition-colors">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-primary transition-colors">Terms of Service</Link>
              <Link to="/refunds" className="hover:text-primary transition-colors">Refund Policy</Link>
            </div>
          </motion.div>
        </motion.div>
      </footer>
    </div>
  );
}

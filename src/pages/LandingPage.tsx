import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Zap, Search, Target, MessageSquare, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";

const features = [
  {
    icon: Search,
    title: "AI-Powered Search",
    description: "Leverage Exa's neural search to find prospects across 4.2B+ web pages with precision.",
  },
  {
    icon: Target,
    title: "Smart Campaigns",
    description: "Organize your outreach into targeted campaigns with custom criteria and enrichment.",
  },
  {
    icon: MessageSquare,
    title: "AI Outreach",
    description: "Generate personalized messages that reference each prospect's unique background.",
  },
];

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20, filter: "blur(4px)" },
  visible: {
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { type: "spring", damping: 20, stiffness: 100 },
  },
};

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Nav */}
      <header className="fixed top-0 z-50 w-full border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-8">
          <div className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            <span className="text-lg font-semibold tracking-tighter text-foreground">Signal</span>
          </div>
          <div className="flex items-center gap-3">
            <Link to="/auth">
              <Button variant="ghost" className="text-muted-foreground hover:text-foreground">
                Sign In
              </Button>
            </Link>
            <Link to="/auth">
              <Button className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg">
                Get Started
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-8 pt-14">
        {/* Background glow */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute left-1/2 top-1/3 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/10 blur-[120px]" />
          <div className="absolute right-1/4 top-1/2 h-[400px] w-[400px] rounded-full bg-accent/5 blur-[100px]" />
        </div>

        <motion.div
          className="relative z-10 mx-auto max-w-4xl text-center"
          variants={containerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.div variants={itemVariants}>
            <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-border bg-secondary/50 px-4 py-1.5 font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
              <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
              AI-Powered Prospect Discovery
            </span>
          </motion.div>

          <motion.h1
            variants={itemVariants}
            className="mt-8 text-5xl font-semibold tracking-tighter text-foreground sm:text-7xl"
          >
            Find the{" "}
            <span className="text-gradient-hero">signal</span>
            <br />
            in the noise.
          </motion.h1>

          <motion.p
            variants={itemVariants}
            className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground"
          >
            AI-powered prospect discovery via Exa Websets. Precision search for the modern outbound stack.
          </motion.p>

          <motion.div variants={itemVariants} className="mt-10 flex items-center justify-center gap-4">
            <Link to="/auth">
              <Button size="lg" className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg transition-shadow">
                Start Searching <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </motion.div>

          <motion.p
            variants={itemVariants}
            className="mt-6 font-mono text-[11px] uppercase tracking-widest text-muted-foreground"
          >
            Scanning 4.2B pages... 12 high-intent matches found.
          </motion.p>
        </motion.div>
      </section>

      {/* Features */}
      <section className="relative border-t border-border px-8 py-24">
        <div className="mx-auto max-w-7xl">
          <motion.div
            className="grid gap-6 md:grid-cols-3"
            variants={containerVariants}
            initial="hidden"
            whileInView="visible"
            viewport={{ once: true, margin: "-100px" }}
          >
            {features.map((feature) => (
              <motion.div
                key={feature.title}
                variants={itemVariants}
                className="group card-border rounded-xl p-6 transition-colors hover:bg-secondary/30"
              >
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                  <feature.icon className="h-5 w-5 text-primary" />
                </div>
                <h3 className="mb-2 text-lg font-semibold tracking-tight text-foreground">
                  {feature.title}
                </h3>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border px-8 py-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-primary" />
            <span className="text-sm font-medium text-foreground">Signal</span>
          </div>
          <p className="font-mono text-[11px] text-muted-foreground">
            © 2026 Signal. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

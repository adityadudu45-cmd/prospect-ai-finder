import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AppShell from "@/components/AppShell";
import { Target, Search, Users, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";

const itemVariants = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
  visible: {
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { type: "spring", damping: 20, stiffness: 100 },
  },
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({ campaigns: 0, searches: 0, results: 0 });

  useEffect(() => {
    if (!user) return;
    const load = async () => {
      const [c, s, r] = await Promise.all([
        supabase.from("campaigns").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("searches").select("id", { count: "exact", head: true }).eq("user_id", user.id),
        supabase.from("search_results").select("id", { count: "exact", head: true }),
      ]);
      setStats({ campaigns: c.count || 0, searches: s.count || 0, results: r.count || 0 });
    };
    load();
  }, [user]);

  const statCards = [
    { label: "Campaigns", value: stats.campaigns, icon: Target },
    { label: "Searches", value: stats.searches, icon: Search },
    { label: "Prospects Found", value: stats.results, icon: Users },
  ];

  return (
    <AppShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-3xl font-semibold tracking-tighter text-foreground">Dashboard</h1>
          <p className="mt-1 text-muted-foreground">Your prospect discovery overview</p>
        </div>

        {/* Stats */}
        <motion.div
          className="grid gap-4 sm:grid-cols-3"
          initial="hidden"
          animate="visible"
          variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
        >
          {statCards.map((stat) => (
            <motion.div
              key={stat.label}
              variants={itemVariants}
              className="card-border rounded-xl bg-gradient-card p-6"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                  {stat.label}
                </span>
                <stat.icon className="h-4 w-4 text-muted-foreground" />
              </div>
              <p className="mt-3 text-3xl font-semibold tracking-tighter text-foreground">
                {stat.value}
              </p>
            </motion.div>
          ))}
        </motion.div>

        {/* Quick actions */}
        <div className="card-border rounded-xl bg-gradient-card p-6">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">Quick Actions</h2>
          <p className="mt-1 text-sm text-muted-foreground">Get started with your next campaign</p>
          <div className="mt-4 flex gap-3">
            <Link to="/campaigns/new">
              <Button className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg">
                <Plus className="mr-2 h-4 w-4" /> New Campaign
              </Button>
            </Link>
            <Link to="/campaigns">
              <Button variant="outline" className="border-border text-foreground hover:bg-secondary">
                View Campaigns
              </Button>
            </Link>
          </div>
        </div>

        {/* Empty state */}
        {stats.campaigns === 0 && (
          <div className="card-border rounded-xl bg-gradient-card p-12 text-center">
            <Search className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-semibold text-foreground">
              The web is quiet. Start a search to listen.
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Create your first campaign to begin discovering prospects.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}

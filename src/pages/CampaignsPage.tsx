import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AppShell from "@/components/AppShell";
import { Plus, Target, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

interface Campaign {
  id: string;
  name: string;
  goal: string;
  tone: string;
  created_at: string;
}

const itemVariants = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
  visible: {
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { type: "spring", damping: 20, stiffness: 100 },
  },
};

export default function CampaignsPage() {
  const { user } = useAuth();
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);

  const loadCampaigns = async () => {
    if (!user) return;
    const { data } = await supabase
      .from("campaigns")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    setCampaigns((data as Campaign[]) || []);
    setLoading(false);
  };

  useEffect(() => { loadCampaigns(); }, [user]);

  const deleteCampaign = async (id: string) => {
    const { error } = await supabase.from("campaigns").delete().eq("id", id);
    if (error) { toast.error("Failed to delete"); return; }
    toast.success("Campaign deleted");
    setCampaigns((prev) => prev.filter((c) => c.id !== id));
  };

  return (
    <AppShell>
      <div className="space-y-8">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tighter text-foreground">Campaigns</h1>
            <p className="mt-1 text-muted-foreground">Manage your outreach campaigns</p>
          </div>
          <Link to="/campaigns/new">
            <Button className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg">
              <Plus className="mr-2 h-4 w-4" /> New Campaign
            </Button>
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-border h-20 animate-pulse rounded-xl bg-secondary/50" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="card-border rounded-xl bg-gradient-card p-12 text-center">
            <Target className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-semibold text-foreground">No campaigns yet</h3>
            <p className="mt-2 text-sm text-muted-foreground">Create your first campaign to start prospecting.</p>
            <Link to="/campaigns/new" className="mt-4 inline-block">
              <Button className="bg-primary text-primary-foreground shadow-glow">
                <Plus className="mr-2 h-4 w-4" /> Create Campaign
              </Button>
            </Link>
          </div>
        ) : (
          <motion.div
            className="space-y-2"
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
          >
            {campaigns.map((campaign) => (
              <motion.div key={campaign.id} variants={itemVariants}>
                <Link
                  to={`/campaigns/${campaign.id}`}
                  className="group flex items-center justify-between card-border rounded-xl p-4 transition-colors hover:bg-secondary/30"
                >
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium text-foreground group-hover:text-foreground">
                      {campaign.name}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">{campaign.goal}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="rounded-full bg-secondary px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
                      {campaign.tone}
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      {new Date(campaign.created_at).toLocaleDateString()}
                    </span>
                    <button
                      onClick={(e) => { e.preventDefault(); deleteCampaign(campaign.id); }}
                      className="rounded-lg p-1.5 text-muted-foreground opacity-0 transition-opacity hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        )}
      </div>
    </AppShell>
  );
}

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const tones = [
  { value: "professional", label: "Professional", description: "Business-appropriate and direct" },
  { value: "casual", label: "Casual", description: "Friendly and conversational" },
  { value: "friendly", label: "Friendly", description: "Warm and personable" },
];

export default function NewCampaignPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [goal, setGoal] = useState("");
  const [context, setContext] = useState("");
  const [tone, setTone] = useState("professional");
  const [loading, setLoading] = useState(false);

  const steps = ["Name", "Goal & Context", "Tone"];

  const canProceed = () => {
    if (step === 0) return name.trim().length > 0;
    if (step === 1) return goal.trim().length > 0;
    return true;
  };

  const handleCreate = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("campaigns")
        .insert({ user_id: user.id, name, goal, context, tone })
        .select()
        .single();
      if (error) throw error;
      toast.success("Campaign created!");
      navigate(`/campaigns/${(data as any).id}`);
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl">
        <button onClick={() => navigate("/campaigns")} className="mb-6 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
          <ArrowLeft className="h-4 w-4" /> Back to Campaigns
        </button>

        <h1 className="text-3xl font-semibold tracking-tighter text-foreground">New Campaign</h1>
        <p className="mt-1 text-muted-foreground">Set up your outreach campaign in 3 steps</p>

        {/* Step indicators */}
        <div className="mt-8 flex gap-2">
          {steps.map((s, i) => (
            <div key={s} className="flex items-center gap-2">
              <div className={cn(
                "flex h-7 w-7 items-center justify-center rounded-full font-mono text-[11px] transition-colors",
                i <= step ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
              )}>
                {i < step ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </div>
              <span className={cn(
                "text-sm",
                i <= step ? "text-foreground" : "text-muted-foreground"
              )}>{s}</span>
              {i < steps.length - 1 && <div className="mx-2 h-px w-8 bg-border" />}
            </div>
          ))}
        </div>

        {/* Step content */}
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          className="mt-8"
        >
          {step === 0 && (
            <div className="space-y-4">
              <label className="block text-sm font-medium text-foreground">Campaign Name</label>
              <Input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Series A Founders in Fintech"
                className="bg-secondary border-border text-foreground placeholder:text-muted-foreground"
                autoFocus
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-6">
              <div>
                <label className="block text-sm font-medium text-foreground">Campaign Goal</label>
                <p className="mt-0.5 text-xs text-muted-foreground">What are you trying to achieve?</p>
                <Textarea
                  value={goal}
                  onChange={(e) => setGoal(e.target.value)}
                  placeholder="e.g., Connect with fintech founders who recently raised Series A..."
                  rows={3}
                  className="mt-2 bg-secondary border-border text-foreground placeholder:text-muted-foreground"
                  autoFocus
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground">Context (optional)</label>
                <p className="mt-0.5 text-xs text-muted-foreground">About you or your company for personalization</p>
                <Textarea
                  value={context}
                  onChange={(e) => setContext(e.target.value)}
                  placeholder="e.g., We're a B2B SaaS helping fintech companies..."
                  rows={3}
                  className="mt-2 bg-secondary border-border text-foreground placeholder:text-muted-foreground"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <label className="block text-sm font-medium text-foreground">Outreach Tone</label>
              {tones.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTone(t.value)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border p-4 text-left transition-colors",
                    tone === t.value
                      ? "border-primary bg-primary/10"
                      : "border-border bg-secondary/50 hover:bg-secondary"
                  )}
                >
                  <div>
                    <span className="text-sm font-medium text-foreground">{t.label}</span>
                    <p className="mt-0.5 text-xs text-muted-foreground">{t.description}</p>
                  </div>
                  {tone === t.value && (
                    <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                      <Check className="h-3 w-3 text-primary-foreground" />
                    </div>
                  )}
                </button>
              ))}
            </div>
          )}
        </motion.div>

        {/* Navigation */}
        <div className="mt-8 flex justify-between">
          <Button
            variant="outline"
            onClick={() => setStep(step - 1)}
            disabled={step === 0}
            className="border-border text-foreground hover:bg-secondary"
          >
            <ArrowLeft className="mr-2 h-4 w-4" /> Back
          </Button>

          {step < 2 ? (
            <Button
              onClick={() => setStep(step + 1)}
              disabled={!canProceed()}
              className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg"
            >
              Next <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          ) : (
            <Button
              onClick={handleCreate}
              disabled={loading || !canProceed()}
              className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg"
            >
              {loading ? "Creating..." : "Create Campaign"}
            </Button>
          )}
        </div>
      </div>
    </AppShell>
  );
}

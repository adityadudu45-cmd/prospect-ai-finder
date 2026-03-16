import { useEffect, useState, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import AppShell from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ArrowLeft, Search, Plus, X, ExternalLink, User, Building, MapPin,
  MessageSquare, Copy, Loader2,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

interface Campaign {
  id: string;
  name: string;
  goal: string;
  context: string;
  tone: string;
  created_at: string;
}

interface SearchRecord {
  id: string;
  query: string;
  status: string;
  result_count: number;
  created_at: string;
}

interface SearchResult {
  id: string;
  search_id: string;
  item_id: string;
  name: string;
  url: string;
  enrichment_data: any;
  created_at: string;
}

const itemVariants = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" },
  visible: {
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { type: "spring", damping: 20, stiffness: 100 },
  },
};

export default function CampaignDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [searches, setSearches] = useState<SearchRecord[]>([]);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(true);

  // Search form
  const [query, setQuery] = useState("");
  const [criteria, setCriteria] = useState<string[]>([]);
  const [newCriterion, setNewCriterion] = useState("");
  const [count, setCount] = useState(10);
  const [searchLoading, setSearchLoading] = useState(false);

  // Outreach
  const [generatingFor, setGeneratingFor] = useState<string | null>(null);
  const [generatedMessage, setGeneratedMessage] = useState<string | null>(null);
  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(null);

  const loadData = useCallback(async () => {
    if (!user || !id) return;

    const [campaignRes, searchesRes] = await Promise.all([
      supabase.from("campaigns").select("*").eq("id", id).single(),
      supabase.from("searches").select("*").eq("campaign_id", id).order("created_at", { ascending: false }),
    ]);

    if (campaignRes.data) setCampaign(campaignRes.data as unknown as Campaign);
    if (searchesRes.data) {
      setSearches(searchesRes.data as unknown as SearchRecord[]);
      // Load results for all searches
      const searchIds = (searchesRes.data as any[]).map((s: any) => s.id);
      if (searchIds.length > 0) {
        const { data: resultsData } = await supabase
          .from("search_results")
          .select("*")
          .in("search_id", searchIds)
          .order("created_at", { ascending: false });
        if (resultsData) setResults(resultsData as unknown as SearchResult[]);
      }
    }
    setLoading(false);
  }, [user, id]);

  useEffect(() => { loadData(); }, [loadData]);

  // Realtime
  useEffect(() => {
    if (!id) return;

    const searchChannel = supabase
      .channel("campaign-searches-" + id)
      .on("postgres_changes", { event: "*", schema: "public", table: "searches" }, () => { loadData(); })
      .subscribe();

    const resultsChannel = supabase
      .channel("campaign-results-" + id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "search_results" }, (payload) => {
        if (payload.new) {
          setResults((prev) => {
            if (prev.some((r) => r.id === (payload.new as SearchResult).id)) return prev;
            return [payload.new as SearchResult, ...prev];
          });
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(searchChannel);
      supabase.removeChannel(resultsChannel);
    };
  }, [id, loadData]);

  const handleSearch = async () => {
    if (!query.trim()) { toast.error("Please enter a search query"); return; }
    setSearchLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("create-search", {
        body: {
          query, entityType: "person",
          criteria: criteria.map((c) => ({ description: c })),
          enrichments: [], count, campaignId: id,
        },
      });
      if (error) throw error;
      toast.success("Search started!", { description: "Results will appear in 30-60 seconds." });
      setQuery(""); setCriteria([]);
    } catch (error: any) {
      toast.error(error.message || "Failed to create search");
    } finally {
      setSearchLoading(false);
    }
  };

  const addCriterion = () => {
    if (newCriterion.trim()) {
      setCriteria([...criteria, newCriterion.trim()]);
      setNewCriterion("");
    }
  };

  const generateOutreach = async (result: SearchResult, messageType: "email" | "linkedin") => {
    if (!campaign) return;
    setGeneratingFor(result.id);
    setSelectedResult(result);
    setGeneratedMessage(null);

    const person = result.enrichment_data?.person;
    const company = result.enrichment_data?.company;

    try {
      const { data, error } = await supabase.functions.invoke("generate-outreach", {
        body: {
          campaign: { goal: campaign.goal, context: campaign.context, tone: campaign.tone },
          prospect: {
            name: result.name,
            position: person?.position,
            company: person?.company?.name || company?.name,
            location: person?.location || company?.location,
            description: person?.description || company?.description,
          },
          messageType,
        },
      });
      if (error) throw error;
      setGeneratedMessage(data.message);
    } catch (error: any) {
      toast.error(error.message || "Failed to generate message");
    } finally {
      setGeneratingFor(null);
    }
  };

  const copyMessage = () => {
    if (generatedMessage) {
      navigator.clipboard.writeText(generatedMessage);
      toast.success("Copied to clipboard");
    }
  };

  if (loading) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </AppShell>
    );
  }

  if (!campaign) {
    return (
      <AppShell>
        <div className="text-center py-20">
          <h2 className="text-xl font-semibold text-foreground">Campaign not found</h2>
          <Button onClick={() => navigate("/campaigns")} className="mt-4 bg-primary text-primary-foreground">
            Back to Campaigns
          </Button>
        </div>
      </AppShell>
    );
  }

  const parseResult = (result: SearchResult) => {
    const person = result.enrichment_data?.person;
    const company = result.enrichment_data?.company;
    return {
      name: result.name || person?.name || company?.name || "Unknown",
      url: result.url || result.enrichment_data?.url || "",
      position: person?.position,
      company: person?.company?.name || company?.name,
      location: person?.location || person?.company?.location || company?.location,
      pictureUrl: person?.pictureUrl,
    };
  };

  return (
    <AppShell>
      <div className="space-y-8">
        {/* Header */}
        <div>
          <button onClick={() => navigate("/campaigns")} className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors">
            <ArrowLeft className="h-4 w-4" /> Back to Campaigns
          </button>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-semibold tracking-tighter text-foreground">{campaign.name}</h1>
              <p className="mt-1 text-muted-foreground">{campaign.goal}</p>
            </div>
            <span className="rounded-full bg-secondary px-3 py-1 font-mono text-[10px] uppercase tracking-widest text-muted-foreground">
              {campaign.tone}
            </span>
          </div>
        </div>

        {/* Search bar - Command style */}
        <div className="card-border rounded-xl bg-background/80 backdrop-blur-xl p-6">
          <h2 className="text-sm font-semibold text-foreground mb-4">
            <Search className="mr-2 inline h-4 w-4 text-primary" />
            New Search
          </h2>
          <div className="space-y-4">
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., CTOs at Series A fintech startups in San Francisco"
              className="bg-secondary border-border text-foreground placeholder:text-muted-foreground"
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />

            {/* Criteria */}
            <div>
              <label className="mb-2 block font-mono text-[11px] uppercase tracking-widest text-muted-foreground">
                Search Criteria (optional)
              </label>
              <div className="flex gap-2">
                <Input
                  value={newCriterion}
                  onChange={(e) => setNewCriterion(e.target.value)}
                  placeholder="Add a criterion..."
                  className="bg-secondary border-border text-foreground placeholder:text-muted-foreground"
                  onKeyDown={(e) => e.key === "Enter" && addCriterion()}
                />
                <Button onClick={addCriterion} variant="outline" size="icon" className="border-border text-foreground hover:bg-secondary shrink-0">
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
              {criteria.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {criteria.map((c, i) => (
                    <span key={i} className="inline-flex items-center gap-1 rounded-full bg-secondary px-3 py-1 font-mono text-[10px] text-muted-foreground">
                      {c}
                      <button onClick={() => setCriteria(criteria.filter((_, idx) => idx !== i))} className="hover:text-foreground">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center gap-4">
              <div>
                <label className="mb-1 block font-mono text-[11px] uppercase tracking-widest text-muted-foreground">Count</label>
                <Input
                  type="number"
                  value={count}
                  onChange={(e) => setCount(parseInt(e.target.value) || 10)}
                  min={1}
                  max={50}
                  className="w-20 bg-secondary border-border text-foreground"
                />
              </div>
              <div className="flex-1" />
              <Button
                onClick={handleSearch}
                disabled={searchLoading || !query.trim()}
                className="bg-primary text-primary-foreground shadow-glow hover:shadow-glow-lg"
              >
                {searchLoading ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Searching...</>
                ) : (
                  <><Search className="mr-2 h-4 w-4" /> Search</>
                )}
              </Button>
            </div>
          </div>
        </div>

        {/* Active searches */}
        {searches.filter((s) => s.status === "processing").length > 0 && (
          <div className="space-y-2">
            {searches.filter((s) => s.status === "processing").map((s) => (
              <div key={s.id} className="relative overflow-hidden card-border rounded-xl p-4">
                <motion.div
                  className="absolute inset-0 scanning-beam w-1/2 h-full"
                  animate={{ x: ["-100%", "200%"] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                />
                <div className="relative flex items-center gap-3">
                  <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
                  <span className="font-mono text-[11px] uppercase tracking-widest text-accent">Processing</span>
                  <span className="text-sm text-muted-foreground">{s.query}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Results */}
        {results.length > 0 && (
          <div>
            <h2 className="mb-4 text-lg font-semibold tracking-tight text-foreground">
              Results
              <span className="ml-2 font-mono text-[11px] text-muted-foreground">{results.length} found</span>
            </h2>
            <motion.div
              className="space-y-2"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
            >
              {results.map((result) => {
                const parsed = parseResult(result);
                return (
                  <motion.div
                    key={result.id}
                    variants={itemVariants}
                    className="card-border rounded-xl p-4 transition-colors hover:bg-secondary/30"
                  >
                    <div className="flex items-start gap-4">
                      {/* Avatar */}
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-secondary">
                        {parsed.pictureUrl ? (
                          <img src={parsed.pictureUrl} alt="" className="h-10 w-10 rounded-lg object-cover" />
                        ) : (
                          <User className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-medium text-foreground">{parsed.name}</h3>
                          {parsed.url && (
                            <a href={parsed.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-foreground">
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-3">
                          {parsed.position && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <User className="h-3 w-3" /> {parsed.position}
                            </span>
                          )}
                          {parsed.company && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <Building className="h-3 w-3" /> {parsed.company}
                            </span>
                          )}
                          {parsed.location && (
                            <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                              <MapPin className="h-3 w-3" /> {parsed.location}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => generateOutreach(result, "email")}
                          disabled={generatingFor === result.id}
                          className="border-border text-foreground hover:bg-secondary text-xs"
                        >
                          {generatingFor === result.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <MessageSquare className="mr-1 h-3 w-3" />}
                          Email
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => generateOutreach(result, "linkedin")}
                          disabled={generatingFor === result.id}
                          className="border-border text-foreground hover:bg-secondary text-xs"
                        >
                          {generatingFor === result.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <MessageSquare className="mr-1 h-3 w-3" />}
                          LinkedIn
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        )}

        {/* Generated message modal */}
        {generatedMessage && selectedResult && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-3xl p-6"
          >
            <div className="card-border rounded-xl bg-card p-6 shadow-strong">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">
                  Generated for {selectedResult.name}
                </h3>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={copyMessage} className="border-border text-foreground hover:bg-secondary text-xs">
                    <Copy className="mr-1 h-3 w-3" /> Copy
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setGeneratedMessage(null); setSelectedResult(null); }} className="text-muted-foreground hover:text-foreground">
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              <pre className="whitespace-pre-wrap text-sm leading-relaxed text-foreground font-sans">
                {generatedMessage}
              </pre>
            </div>
          </motion.div>
        )}

        {/* Empty state */}
        {results.length === 0 && searches.filter((s) => s.status === "processing").length === 0 && (
          <div className="card-border rounded-xl bg-gradient-card p-12 text-center">
            <Search className="mx-auto h-12 w-12 text-muted-foreground/50" />
            <h3 className="mt-4 text-lg font-semibold text-foreground">
              The web is quiet. Start a search to listen.
            </h3>
            <p className="mt-2 text-sm text-muted-foreground">
              Use the search bar above to find prospects.
            </p>
          </div>
        )}
      </div>
    </AppShell>
  );
}

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const payload = await req.json();
    const eventType = payload.type;
    const websetId = payload.data?.webset?.id || payload.data?.id;

    if (!websetId) {
      return new Response(JSON.stringify({ received: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { data: search, error: searchError } = await supabaseClient
      .from('searches').select('*').eq('webset_id', websetId).single();

    if (searchError || !search) {
      return new Response(JSON.stringify({ error: 'Search not found' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (eventType === 'webset.idle' || eventType === 'webset.updated') {
      if (payload.data?.status === 'idle') {
        const exaApiKey = Deno.env.get('EXA_API_KEY');
        if (!exaApiKey) throw new Error('EXA_API_KEY not configured');

        const itemsResponse = await fetch(`https://api.exa.ai/websets/v0/websets/${websetId}/items`, {
          headers: { 'x-api-key': exaApiKey },
        });

        if (!itemsResponse.ok) throw new Error(`Failed to fetch items: ${await itemsResponse.text()}`);
        const itemsData = await itemsResponse.json();

        if (itemsData.data && itemsData.data.length > 0) {
          const results = itemsData.data.map((item: any) => ({
            search_id: search.id, item_id: item.id,
            name: item.properties?.name || item.sourceContent?.title || 'Unknown',
            url: item.url || '',
            enrichment_data: { ...item.properties, enrichments: item.enrichments, sourceContent: item.sourceContent },
          }));
          await supabaseClient.from('search_results').upsert(results, { onConflict: 'item_id' });
          await supabaseClient.from('searches').update({ status: 'completed', result_count: results.length }).eq('id', search.id);
        } else {
          await supabaseClient.from('searches').update({ status: 'completed', result_count: 0 }).eq('id', search.id);
        }
      }
    }

    if (eventType === 'webset.item.created') {
      const item = payload.data;
      if (item) {
        await supabaseClient.from('search_results').upsert([{
          search_id: search.id, item_id: item.id,
          name: item.properties?.name || item.sourceContent?.title || 'Unknown',
          url: item.url || '',
          enrichment_data: { ...item.properties, enrichments: item.enrichments, sourceContent: item.sourceContent },
        }], { onConflict: 'item_id' });
        const { count } = await supabaseClient.from('search_results').select('*', { count: 'exact', head: true }).eq('search_id', search.id);
        await supabaseClient.from('searches').update({ result_count: count || 0 }).eq('id', search.id);
      }
    }

    return new Response(JSON.stringify({ success: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in exa-webhook:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

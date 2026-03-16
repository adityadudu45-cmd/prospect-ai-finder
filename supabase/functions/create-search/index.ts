import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

declare const EdgeRuntime: {
  waitUntil(promise: Promise<unknown>): void;
};

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: req.headers.get('Authorization')! } } }
    );

    const { data: { user } } = await supabaseClient.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { query, entityType, criteria, enrichments, count, campaignId } = await req.json();
    const exaApiKey = Deno.env.get('EXA_API_KEY');
    if (!exaApiKey) throw new Error('EXA_API_KEY not configured');

    const searchCriteria = criteria && criteria.length > 0
      ? criteria.map((c: any) => ({ description: c.description || c }))
      : [{ description: `Matches the search query: ${query}` }];

    const enrichmentConfigs = enrichments && enrichments.length > 0
      ? enrichments.map((e: any) => ({ description: e.description, format: e.format || 'text' }))
      : [];

    const requestBody: any = {
      search: {
        query,
        entity: { type: entityType || 'company' },
        count: count || 10,
        criteria: searchCriteria,
      },
    };

    if (enrichmentConfigs.length > 0) {
      requestBody.enrichments = enrichmentConfigs;
    }

    console.log('API request body:', JSON.stringify(requestBody, null, 2));

    const websetResponse = await fetch('https://api.exa.ai/websets/v0/websets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': exaApiKey },
      body: JSON.stringify(requestBody),
    });

    if (!websetResponse.ok) {
      const error = await websetResponse.text();
      console.error('Webset creation failed:', error);
      throw new Error(`Failed to create webset: ${error}`);
    }

    const websetData = await websetResponse.json();
    const websetId = websetData.id;
    console.log('Webset created:', websetId);

    const { data: searchRecord, error: dbError } = await supabaseClient
      .from('searches')
      .insert({
        user_id: user.id, query, entity_type: entityType,
        criteria: JSON.stringify(criteria), enrichments: JSON.stringify(enrichments),
        webset_id: websetId, status: 'processing', campaign_id: campaignId || null,
      })
      .select().single();

    if (dbError) throw dbError;

    const serviceClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const pollForResults = async () => {
      const maxAttempts = 30;
      let attempts = 0;
      while (attempts < maxAttempts) {
        attempts++;
        await new Promise(resolve => setTimeout(resolve, 10000));
        try {
          const statusResponse = await fetch(`https://api.exa.ai/websets/v0/websets/${websetId}`, {
            headers: { 'x-api-key': exaApiKey },
          });
          if (!statusResponse.ok) continue;
          const websetStatus = await statusResponse.json();
          if (websetStatus.status === 'idle') {
            const itemsResponse = await fetch(`https://api.exa.ai/websets/v0/websets/${websetId}/items`, {
              headers: { 'x-api-key': exaApiKey },
            });
            if (!itemsResponse.ok) break;
            const itemsData = await itemsResponse.json();
            if (itemsData.data && itemsData.data.length > 0) {
              const results = itemsData.data.map((item: any) => ({
                search_id: searchRecord.id, item_id: item.id,
                name: item.properties?.person?.name || item.properties?.company?.name || 'Unknown',
                url: item.properties?.url || '',
                enrichment_data: item.properties || {},
              }));
              await serviceClient.from('search_results').upsert(results, { onConflict: 'item_id' });
              await serviceClient.from('searches').update({ status: 'completed', result_count: results.length }).eq('id', searchRecord.id);
            } else {
              await serviceClient.from('searches').update({ status: 'completed', result_count: 0 }).eq('id', searchRecord.id);
            }
            break;
          }
        } catch (pollError) { console.error('Polling error:', pollError); }
      }
      if (attempts >= maxAttempts) {
        await serviceClient.from('searches').update({ status: 'timeout' }).eq('id', searchRecord.id);
      }
    };

    EdgeRuntime.waitUntil(pollForResults());

    return new Response(JSON.stringify({ success: true, search: searchRecord, websetId }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in create-search:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

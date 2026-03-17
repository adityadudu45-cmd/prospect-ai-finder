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

    // Build a refined search query using criteria
    let searchQuery = query;
    if (criteria && criteria.length > 0) {
      const criteriaText = criteria.map((c: any) => c.description || c).join('. ');
      searchQuery = `${query}. ${criteriaText}`;
    }

    // Use Exa standard Search API (works on all plans)
    const searchBody: any = {
      query: searchQuery,
      type: 'auto',
      numResults: Math.min(count || 10, 30),
      contents: {
        text: { maxCharacters: 500 },
        highlights: { numSentences: 2 },
      },
    };

    console.log('Exa search request:', JSON.stringify(searchBody, null, 2));

    const exaResponse = await fetch('https://api.exa.ai/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': exaApiKey,
      },
      body: JSON.stringify(searchBody),
    });

    if (!exaResponse.ok) {
      const errorText = await exaResponse.text();
      console.error('Exa search failed:', exaResponse.status, errorText);
      throw new Error(`Exa search failed (${exaResponse.status}): ${errorText}`);
    }

    const exaData = await exaResponse.json();
    console.log('Exa search returned', exaData.results?.length || 0, 'results');

    // Insert the search record
    const { data: searchRecord, error: dbError } = await supabaseClient
      .from('searches')
      .insert({
        user_id: user.id,
        query,
        entity_type: entityType || 'person',
        criteria: criteria ? JSON.stringify(criteria) : null,
        enrichments: enrichments ? JSON.stringify(enrichments) : null,
        webset_id: null,
        status: 'completed',
        campaign_id: campaignId || null,
        result_count: exaData.results?.length || 0,
      })
      .select()
      .single();

    if (dbError) {
      console.error('DB insert error:', dbError);
      throw dbError;
    }

    // Insert results using service role client (bypasses RLS on search_results)
    if (exaData.results && exaData.results.length > 0) {
      const serviceClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const results = exaData.results.map((item: any) => {
        // Try to extract person/company info from the result
        const title = item.title || '';
        const url = item.url || '';
        const text = item.text || '';
        const highlights = item.highlights || [];

        // Extract name from title - often "Name - Title at Company" or "Name | LinkedIn"
        let name = title.split(' - ')[0]?.split(' | ')[0]?.trim() || title;
        // Clean up common suffixes
        name = name.replace(/\s*\|.*$/, '').replace(/\s*-\s*LinkedIn.*$/i, '').trim();
        if (!name || name.length > 100) name = title.slice(0, 100);

        // Try to extract position and company from title
        const titleParts = title.split(' - ');
        let position = '';
        let company = '';
        if (titleParts.length >= 3) {
          position = titleParts[1]?.trim() || '';
          company = titleParts[2]?.trim() || '';
        } else if (titleParts.length === 2) {
          // Could be "Name - Company" or "Name - Position at Company"
          const secondPart = titleParts[1]?.trim() || '';
          if (secondPart.toLowerCase().includes(' at ')) {
            const atParts = secondPart.split(/\s+at\s+/i);
            position = atParts[0]?.trim() || '';
            company = atParts[1]?.trim() || '';
          } else {
            company = secondPart;
          }
        }

        return {
          search_id: searchRecord.id,
          item_id: item.id || `exa-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          name: name || 'Unknown',
          url,
          enrichment_data: {
            person: {
              name,
              position: position || undefined,
              company: company ? { name: company } : undefined,
              description: text?.slice(0, 500) || highlights?.join(' ') || '',
            },
            url,
            title,
            text: text?.slice(0, 1000),
            highlights,
            publishedDate: item.publishedDate,
            author: item.author,
            score: item.score,
          },
        };
      });

      const { error: resultsError } = await serviceClient
        .from('search_results')
        .insert(results);

      if (resultsError) {
        console.error('Results insert error:', resultsError);
        // Don't throw - the search was successful, just results storage failed
      }
    }

    return new Response(JSON.stringify({
      success: true,
      search: searchRecord,
      resultCount: exaData.results?.length || 0,
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in create-search:', error);
    return new Response(JSON.stringify({
      error: error instanceof Error ? error.message : 'Unknown error',
    }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

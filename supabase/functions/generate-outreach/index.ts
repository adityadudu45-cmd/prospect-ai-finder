import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { campaign, prospect, messageType } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) throw new Error('LOVABLE_API_KEY is not configured');

    const toneInstructions: Record<string, string> = {
      professional: 'Keep a professional, business-appropriate tone. Be concise and direct.',
      casual: 'Use a friendly, conversational tone. Feel free to be more relaxed.',
      friendly: 'Be warm and personable. Show genuine interest and enthusiasm.',
    };

    const lengthInstructions = messageType === 'email'
      ? 'Write 3-4 short paragraphs. Include a subject line at the start.'
      : 'Keep it under 300 characters for LinkedIn connection request, or under 1000 characters for a LinkedIn message.';

    const systemPrompt = `You are an expert at writing personalized outreach messages that get responses.
Your messages are highly personalized, clear about value proposition, concise and easy to read, with a clear call-to-action.
${toneInstructions[campaign.tone] || toneInstructions.professional}
${lengthInstructions}`;

    const userPrompt = `Write a ${messageType === 'email' ? 'cold email' : 'LinkedIn message'} for:

CAMPAIGN GOAL: ${campaign.goal}
${campaign.context ? `ABOUT ME/MY COMPANY: ${campaign.context}` : ''}

RECIPIENT:
- Name: ${prospect.name}
${prospect.position ? `- Position: ${prospect.position}` : ''}
${prospect.company ? `- Company: ${prospect.company}` : ''}
${prospect.location ? `- Location: ${prospect.location}` : ''}
${prospect.description ? `- Background: ${prospect.description}` : ''}

Write a personalized ${messageType === 'email' ? 'email (with subject line)' : 'LinkedIn message'} that references their background, explains why you're reaching out, and has a clear CTA.
${messageType === 'email' ? 'Format: Start with "Subject: [subject line]" on the first line.' : ''}`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${LOVABLE_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'google/gemini-3-flash-preview',
        messages: [{ role: 'system', content: systemPrompt }, { role: 'user', content: userPrompt }],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) return new Response(JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }), { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      if (response.status === 402) return new Response(JSON.stringify({ error: 'AI credits exhausted. Please add credits.' }), { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
      const errText = await response.text();
      console.error('AI gateway error:', response.status, errText);
      throw new Error('Failed to generate message');
    }

    const data = await response.json();
    const generatedMessage = data.choices?.[0]?.message?.content;
    if (!generatedMessage) throw new Error('No message generated');

    return new Response(JSON.stringify({ message: generatedMessage }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    console.error('Error in generate-outreach:', error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unknown error' }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

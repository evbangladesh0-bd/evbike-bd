export async function onRequest(context) {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders, status: 204 });
  }

  if (context.request.method === 'POST') {
    try {
      const bucket = context.env.MEDIA; 
      
      if (!bucket) {
        return new Response(JSON.stringify({ error: 'R2 bucket (MEDIA) is not configured' }), {
          status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const contentType = context.request.headers.get('Content-Type');
      if (!contentType || !contentType.startsWith('image/')) {
        return new Response(JSON.stringify({ error: 'Only images are allowed' }), { 
            status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        });
      }

      const arrayBuffer = await context.request.arrayBuffer();
      const fileName = `img_${Date.now()}.webp`; 

      await bucket.put(fileName, arrayBuffer, {
        httpMetadata: { contentType: contentType }
      });

      return new Response(JSON.stringify({ url: `/${fileName}` }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  }

  return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
}

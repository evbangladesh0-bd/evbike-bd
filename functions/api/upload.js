export async function onRequest(context) {
  // 1. CORS হেডার সেট করা (ব্রাউজারকে অনুমতি দেওয়ার জন্য)
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  };

  // 2. OPTIONS রিকোয়েস্ট হ্যান্ডেল করা (৪০৫ এরর সমাধানের জন্য)
  if (context.request.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders, status: 204 });
  }

  // 3. POST রিকোয়েস্ট হ্যান্ডেল করা (ছবি আপলোড)
  if (context.request.method === 'POST') {
    try {
      const bucket = context.env.MEDIA; // R2 বাইন্ডিং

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
      // ফাইলের নাম তৈরি করা (যেমন: img_16987654321.webp)
      const fileName = `img_${Date.now()}.webp`;

      // R2-তে ছবি সেভ করা
      await bucket.put(fileName, arrayBuffer, {
        httpMetadata: { contentType: contentType }
      });

      // =====================================================================
      // 🚨 অত্যন্ত গুরুত্বপূর্ণ: এখানে আপনার R2 বাকেটের Public URL বসান
      // =====================================================================
      const publicUrl = "https://pub-xxxxxxxxxxxx.r2.dev"; // <--- এই লিংকটি আপনার নিজের লিংক দিয়ে পরিবর্তন করুন

      // আপলোড সফল হলে পূর্ণাঙ্গ URL রিটার্ন করা
      return new Response(JSON.stringify({ url: `${publicUrl}/${fileName}` }), {
        status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });

    } catch (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }
  }

  // অন্য কোনো মেথড (যেমন GET) হলে 405 রিটার্ন করবে
  return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
}

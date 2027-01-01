import { createClientFromRequest } from 'npm:@base44/sdk@0.8.31';

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ success: false, error: "Unauthorized" }, { status: 401 });
    if (user.role !== 'admin') return Response.json({ success: false, error: "Administrator required" }, { status: 403 });

    const apiKey = Deno.env.get("DEEEPSEEK_API_KEY");
    if (!apiKey) {
      return Response.json({ success: false, error: "DEEEPSEEK_API_KEY secret not found in environment." }, { status: 500 });
    }

    const startTime = Date.now();
    
    // We ping the /v1/models endpoint to test network egress + auth validity
    // OpenAI protocol standard
    const response = await fetch('https://api.deepseek.com/v1/models', {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      }
    });

    const data = await response.json();
    const duration = Date.now() - startTime;

    return Response.json({
      success: response.ok,
      http_status: response.status,
      latency_ms: duration,
      payload: data
    });

  } catch (error) {
    return Response.json({ 
      success: false, 
      error: error.message,
      name: error.name
    }, { status: 500 });
  }
});
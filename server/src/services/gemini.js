export async function draftReleaseNotes({ version, environment, notes }) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error('Gemini is not configured. Set GEMINI_API_KEY on the server.');
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: `Rewrite these release notes clearly and concisely. Use only the facts supplied. Return plain text, under 1000 characters.\nVersion: ${version}\nEnvironment: ${environment}\nNotes: ${notes}` }] }],
      generationConfig: { maxOutputTokens: 512 },
    }),
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('Gemini could not generate a draft. Try again later.');
  const result = await response.json();
  const text = result.candidates?.[0]?.content?.parts?.filter(part => !part.thought).map(part => part.text || '').join('').trim();
  if (!text) throw new Error('Gemini returned no draft. Try again.');
  return text.slice(0, 1000);
}

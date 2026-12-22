import { timingSafeEqual } from 'node:crypto';

const headers = {
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8'
};
const reply = (status, body) => new Response(JSON.stringify(body), { status, headers });
function sameSecret(a, b) {
  const aa = Buffer.from(String(a || ''), 'utf8');
  const bb = Buffer.from(String(b || ''), 'utf8');
  return aa.length === bb.length && timingSafeEqual(aa, bb);
}

function pickPet() {
  const r = Math.random() * 100;
  if (r < 30) return 'a Chihuahua';
  if (r < 55) return 'a rabbit';
  if (r < 75) return 'a domestic cat';
  if (r < 90) return 'a dog of a breed other than Chihuahua';
  return 'a small friendly pet animal other than a dog, cat, rabbit, turtle or tortoise, such as a guinea pig or hamster';
}

export default {
  async fetch(request) {
    if (request.method !== 'POST')
      return reply(405, { error: 'POSTで送信してください' });
    if (!process.env.OPENAI_API_KEY || !process.env.GENGORO_ART_CODE)
      return reply(503, { error: '画像生成の設定がありません' });
    let body;
    try {
      body = await request.json();
    } catch {
      return reply(400, { error: '送信データを読み取れませんでした' });
    }
    if (!sameSecret(body.code, process.env.GENGORO_ART_CODE))
      return reply(401, { error: '合言葉が違います' });
    const text = String(body.text || '').trim().slice(0, 700);
    if (!text)
      return reply(400, { error: '先にガチャを回してください' });
    const quality = body.quality === 'medium' ? 'medium' : 'low';
    const pets = [pickPet(), pickPet()];
    const prompt =
      (quality === 'low' ? 'Create a lively humorous Japanese manga-style one-panel illustration in a horizontal 4:3 landscape composition. ' : 'Create a photorealistic live-action comedy photograph in horizontal 4:3 composition, not a manga, drawing, cartoon or illustration. Use realistic textures, natural anatomy, bright colorful lighting and exaggerated slapstick reactions and poses. ') +
      (quality === 'low'
        ? 'Use vivid, rich, saturated colors with strong contrast and bold, clean, clearly defined manga outlines. Give characters lively expressions, dynamic poses, and distinct colorful clothing. Make the composition bright, punchy, crisp, and immediately readable, with solid color fills and confident shading. Avoid washed-out colors, pale pastels, watercolor washes, faded or hazy looks, excessive white overlays, and photorealism. '
        : 'Bright, high-key commercial comedy photography with even, cheerful illumination, rich saturated colors, crisp realistic photographic detail and clear faces. Capture the funniest decisive moment of a playful slapstick scene, with unmistakably exaggerated facial reactions, expressive body language and energetic composition. Keep people and animals anatomically natural, with coherent shadows and reflections. Avoid horror, ghostly figures, translucent people, eerie lighting, gloomy shadows, distorted faces, extra limbs and surreal visual artifacts. ') +
      'Include exactly two clearly visible pet companions: pet one is ' + pets[0] + '; pet two is ' + pets[1] + '. Show two distinct individual animals even if both are the same species. Give each a natural pose and an expressive reaction appropriate to the scene, without distracting from the main action. Do not add extra pet companions. Never depict turtles or tortoises. When a Chihuahua appears, portray it as an irresistibly cute, small, friendly companion with a rounded expressive face, large sparkling gentle eyes, a tiny black nose, soft fluffy fur, neat petite ears, and a cheerful endearing expression; keep natural Chihuahua anatomy and avoid fierce, distorted, or scary features. ' +
      (quality === 'medium' ? 'Keep the humor playful and broadly shareable. If the scene involves toilet humor, bodily fluids or excrement, convey it through clean, stylized comic props, harmless visual symbols, or exaggerated reactions rather than realistic waste, visible streams, wet stains, or graphic detail. Keep the overall image photographic, bright and colorful. Make this a spectacular, absurd live-action slapstick comedy, far more outrageous than an ordinary funny photo. Preserve the main characters of the scene, setting, action and outcome. Amplify the funniest action with exaggerated but recognizable facial expressions, dramatic body language, dynamic perspective and harmless physical chaos. Where appropriate, show flying hats or loose props, spectacular splashes, or comically startled background reactions; choose only details that fit this particular scene, not a repetitive formula. Give the two pets distinct comic roles, for example one comically alarmed and the other hilariously calm. Make the visual punchline immediately clear and memorable. Keep everyone unharmed, with no blood, gore, painful injuries, humiliation or cruelty. ' : '') +
      'No captions, logos, watermarks, or readable text. Scene: ' + text;
    const response = await fetch(
      'https://api.openai.com/v1/images/generations',
      {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + process.env.OPENAI_API_KEY,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: 'gpt-image-2',
          prompt,
          size: quality === 'medium' ? '2048x1536' : '960x720',
          quality: 'low',
          output_format: 'jpeg',
          n: 1
        })
      }
    );
    const result = await response.json();
    if (!response.ok)
      return reply(response.status, { error: result?.error?.message || '画像生成に失敗しました' });
    const b64 = result?.data?.[0]?.b64_json;
    if (!b64)
      return reply(502, { error: '画像データを受け取れませんでした' });
    return new Response(Buffer.from(b64, 'base64'), {
      headers: { 'Cache-Control': 'no-store', 'Content-Type': 'image/jpeg' }
    });
  }
};

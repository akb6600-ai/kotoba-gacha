import { timingSafeEqual } from 'node:crypto';

const headers = {

  'Cache-Control': 'no-store',

  'Content-Type': 'application/json; charset=utf-8'

};

const reply = (status, body) =>

  new Response(JSON.stringify(body), { status, headers });

function sameSecret(a, b) {

  const aa = Buffer.from(String(a || ''), 'utf8');

  const bb = Buffer.from(String(b || ''), 'utf8');

  return aa.length === bb.length && timingSafeEqual(aa, bb);

}

const otherDogs=['Shiba Inu','Welsh Corgi','Toy Poodle','Golden Retriever','Dachshund','Beagle',
  'Siberian Husky','Dalmatian','Labrador Retriever','Pomeranian','French Bulldog'];
const otherAnimals=['a small bird','a squirrel','a hedgehog','a fox','a hamster'];
function drawCompanion(random=Math.random){
  const roll=Math.floor(random()*100);
  if(roll<30)return 'a Chihuahua';
  if(roll<55)return 'a rabbit';
  if(roll<75)return 'a cat';
  const pool=roll<90?otherDogs:otherAnimals;
  const selected=pool[Math.floor(random()*pool.length)];
  return roll<90?'a '+selected+' dog':selected;
}

const knownCompanions = new Set([
  'a Chihuahua', 'a rabbit', 'a cat', ...otherDogs.map(breed => 'a ' + breed + ' dog'), ...otherAnimals
]);
const clientCompanionMarker = '\nCompanion direction: Add only ';
const legacyCompanionMarker = '\nAnimal direction (instead of optional default companions): Include ';

function sceneAndCompanion(text) {
  const index = text.lastIndexOf(clientCompanionMarker);
  if (index > 0) {
    const candidate = text.slice(index + clientCompanionMarker.length).split(' unless it clashes with the scene.')[0];
    if (knownCompanions.has(candidate)) return { scene: text.slice(0, index), animal: candidate };
  }
  const legacy = text.lastIndexOf(legacyCompanionMarker);
  return { scene: legacy > 0 ? text.slice(0, legacy) : text, animal: drawCompanion() };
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

    const { scene, animal } = sceneAndCompanion(text);

    const quality = body.quality === 'medium' ? 'medium' : 'low';

    const prompt =

      (quality === 'low' ? 'Create a lively humorous Japanese manga-style one-panel illustration in a horizontal 4:3 landscape composition. ' : 'Create a photorealistic live-action comedy photograph in horizontal 4:3 composition, not a manga, drawing, cartoon or illustration. Use realistic textures, natural anatomy, bright colorful lighting and exaggerated slapstick reactions and poses. ') +

      (quality === 'low'
        ? 'Use vivid, rich, saturated colors with strong contrast and bold, clean, clearly defined manga outlines. Give characters lively expressions, dynamic poses, and distinct colorful clothing. Make the composition bright, punchy, crisp, and immediately readable, with solid color fills and confident shading. Avoid washed-out colors, pale pastels, watercolor washes, faded or hazy looks, excessive white overlays, and photorealism. '
        : 'Expressive people, vivid colors, realistic photographic detail, dramatic comic timing and energetic composition. ') +

      'Scene: ' + scene + '\n' +
      'Keep the main subject, action, and outcome, as well as any animals explicitly named, except turtles. Do not depict turtles. ' +
      'If it fits naturally, add only ' + animal + ' as a supporting character. Do not duplicate a named animal or add another mascot. ' +
      'Match the animal’s expression, gaze, and body language to the action and punchline, instead of using a default smile. ' +
      'For a sudden mishap, it can flinch or peer at what happened. For a fun moment, it can look delighted. Keep the animal in a supporting role. ' +
      'If a Chihuahua appears, make it small and endearing with a rounded expressive face and natural anatomy. ' +
      'No captions, logos, watermarks, or readable text.';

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

      return reply(response.status, {

        error: result?.error?.message || '画像生成に失敗しました'

      });

    const b64 = result?.data?.[0]?.b64_json;

    if (!b64)

      return reply(502, { error: '画像データを受け取れませんでした' });

    return new Response(Buffer.from(b64, 'base64'), {

      headers: {

        'Cache-Control': 'no-store',

        'Content-Type': 'image/jpeg'

      }

    });

  }

};


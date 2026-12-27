/**
 * What people in the game know about their world, for the model (talk/npcChat.ts) and for Prof. Wynn's facts
 * (talk/professorFacts.ts): the ten sentences of `.design/voice.md`, each only from the moment the player may hear it. Before Ash Route
 * nobody says what the Office does to feed the towns, and before the eighth badge nobody speaks of Varn's plan.
 */
const SAW_THE_PRICE = 'saw_assessment';
const VARNS_PLAN = 'act3_started';
const NAME_SAVED = 'name_held';

export function worldFacts(flags: ReadonlySet<string>): string[] {
  const out = ['The world is made of memories, and Ewamon are memories that came alive.', 'Trainers catch Ewamon, and every one they catch is saved in their Dex.'];
  if (!flags.has(SAW_THE_PRICE)) return [...out, 'The light is getting greyer and nobody knows why.', 'The Office of Provision makes sure every town has enough food.'];
  out.push(
    'The world is slowly fading: places turn grey, and people forget words and names.',
    'Forty-one years ago, in the Grey Year, nothing would grow and four thousand one hundred people starved.',
    'The Office of Provision takes wild Ewamon and turns them into food, medicine and buildings, so nobody starves again.',
    'The place the Ewamon came from turns grey, and the people there start to forget things.',
  );
  if (flags.has(NAME_SAVED)) out.push("The new Champion saved the world's true name in a Dex, so nobody can use it up. The Office still feeds the towns, but now it has to check what it takes.");
  else if (flags.has(VARNS_PLAN)) out.push("Odile Varn, who runs the Office, wants to use up the world's true name, so that the world can never fade again. Then people would forget each other.");
  return out;
}

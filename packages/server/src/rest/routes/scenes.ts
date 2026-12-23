/**
 * Cutscenes over REST: `POST /start` (the opening's choice: the first Ewamon and the look of an account that registered
 * without a starter) and `POST /scenes/seen/:id` (a scene was watched or skipped).
 */
import { OPENING_EXIT, BODIES, SCENE_IDS, STORY, beatDoneFlag, sceneSeenFlag } from '@ewa/content';
import { SceneParams, SceneSeenRes, startRequestFor } from '@ewa/protocol';
import type { FastifyInstance } from 'fastify';
import { grantStarter } from '../../game/starter';
import { completeBeatInTx } from '../../rooms/storyBeats';
import { HttpError, out, rateLimit, requireAuth } from '../http';
import type { RestDeps } from '../http';
import { meView } from './me';

const startReq = startRequestFor(BODIES.map((b) => b.id));
/** `first_witness`: Wynn's beat, the only one in which the player chooses a starter. */
const STARTER_BEAT = STORY.find((b) => b.starter)!;

export function registerSceneRoutes(app: FastifyInstance, deps: RestDeps): void {
  const { repos, content, clock } = deps;
  const onRequest = requireAuth(deps);

  /** Once per account: the row lock makes a second call, racing or not, see the first one's creature. */
  app.post('/start', { onRequest, preHandler: rateLimit(deps, 'start') }, async (req) => {
    const { starter, body } = startReq.parse(req.body);
    const id = req.user.sub;
    const now = new Date(clock());
    await repos.db.transaction(async (tx) => {
      await repos.players.lock(tx, id);
      const owned = (await repos.creatures.byOwner(tx, id)).length;
      if (owned > 0 || (await repos.progress.flags(tx, id)).includes(beatDoneFlag(STARTER_BEAT.id))) throw new HttpError(409, 'alreadyStarted');
      await grantStarter(tx, repos, content, id, starter, now);
      await repos.players.setIdentity(tx, id, { body });
      // the world opens where the scene leaves the player
      await repos.players.setPosition(tx, id, OPENING_EXIT.zoneId, OPENING_EXIT.x, OPENING_EXIT.z, OPENING_EXIT.angle);
      await repos.audit.write(tx, { actorId: id, action: 'account.start', subject: id, detail: { starter, body } }, now);
      await completeBeatInTx(tx, repos, id, STARTER_BEAT, now);
    });
    return meView(deps, id);
  });

  app.post('/scenes/seen/:id', { onRequest, preHandler: rateLimit(deps) }, async (req) => {
    const { id } = SceneParams.parse(req.params);
    if (!SCENE_IDS.includes(id)) throw new HttpError(404, 'NotFound');
    const flags = await repos.db.transaction(async (tx) => {
      await repos.progress.setFlags(tx, req.user.sub, [sceneSeenFlag(id)], new Date(clock()));
      return repos.progress.flags(tx, req.user.sub);
    });
    return out(deps, SceneSeenRes, { flags });
  });
}

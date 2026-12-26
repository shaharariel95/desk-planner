import { answerCheck, warmUp, type Assets } from '../src/check/answerCheck'

// Cloudflare's free plan allows 10 ms of CPU a request, and start-up doesn't count towards it.
await warmUp()

/** Cloudflare Pages runs this for `/check`; nothing it is sent is stored. */
export const onRequest = ({ request, env }: { request: Request; env: { ASSETS: Assets } }): Promise<Response> => answerCheck(request, env.ASSETS)

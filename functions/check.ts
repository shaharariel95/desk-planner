import { answerCheck, warmUp } from '../src/check/answerCheck'

// Cloudflare's free plan allows 10 ms of CPU a request, and start-up doesn't count towards it.
await warmUp()

/** Cloudflare Pages runs this for `/check`; nothing it is sent is stored. */
export const onRequest = ({ request }: { request: Request }): Promise<Response> => answerCheck(request)

import { answerCheck, warmUp, type Assets } from '../../src/check/answerCheck'

await warmUp()

/** Cloudflare Pages runs this for `/c/` and anything after it: `/check` for tools that drop or limit the query. */
export const onRequest = ({ request, env }: { request: Request; env: { ASSETS: Assets } }): Promise<Response> => answerCheck(request, env.ASSETS)

import { answerCheck, warmUp } from '../../src/check/answerCheck'

await warmUp()

/** Cloudflare Pages runs this for `/c/` and anything after it: `/check` for tools that drop or limit the query. */
export const onRequest = ({ request }: { request: Request }): Promise<Response> => answerCheck(request)

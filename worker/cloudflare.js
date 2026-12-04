import scout from "../dist/server/index.js";

export default {
  fetch(request, env, context) {
    return scout.fetch(request, { ...env, SCOUT_HOST: "cloudflare" }, context);
  },
};

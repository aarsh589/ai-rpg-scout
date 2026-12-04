import scout from "../dist/server/index.js";

export default {
  fetch(request, env, context) {
    const url = new URL(request.url);
    if (url.protocol === "http:" && !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) {
      url.protocol = "https:";
      return Response.redirect(url.href, 308);
    }
    return scout.fetch(request, { ...env, SCOUT_HOST: "cloudflare" }, context);
  },
};

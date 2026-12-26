const FOLDER = `${import.meta.dir}/../public`;

/** The landing page, with one address for each file in `public`. */
export const landingRoutes = () => {
  const routes: Record<string, Response> = { "/": new Response(Bun.file(`${FOLDER}/index.html`)) };
  for (const path of new Bun.Glob("**/*").scanSync(FOLDER)) {
    // Fonts and pictures never change under the same name. The browser asks again for everything else.
    const cache = /\.(woff2|webp)$/.test(path) ? "max-age=604800" : "no-cache";
    routes[`/${path}`] = new Response(Bun.file(`${FOLDER}/${path}`), { headers: { "Cache-Control": cache } });
  }
  return routes;
};

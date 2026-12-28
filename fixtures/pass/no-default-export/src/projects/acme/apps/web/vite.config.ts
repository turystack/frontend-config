// A checkout under a folder named `src` (~/src/acme/…): the absolute path has a
// `src` segment, so the config file is spared by its name, not by its place.
const defineConfig = (config: object) => config

export default defineConfig({
  server: {
    port: 3100,
  },
})

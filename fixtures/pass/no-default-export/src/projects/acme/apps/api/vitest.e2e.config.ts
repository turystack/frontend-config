const mergeConfig = (config: object) => config

export default mergeConfig({
  test: {
    include: ["**/*.e2e.test.ts"],
  },
})

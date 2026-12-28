declare const toast: { error: (message: string) => void }
declare function cancelOrder(): Promise<void>
declare function errorText(error: unknown): string

export async function run() {
  try {
    await cancelOrder()
  } catch (error) {
    toast.error(errorText(error))
  }
}

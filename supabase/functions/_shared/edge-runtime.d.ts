declare global {
  const Supabase: {
    ai: {
      Session: new (model: string) => {
        run(
          input: string,
          options: { mean_pool: boolean; normalize: boolean },
        ): Promise<Float32Array | number[]>
      }
    }
  }
}

export {}

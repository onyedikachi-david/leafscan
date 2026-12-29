// Web stand-in for `nsh-extra` (native iOS/Android/Desktop targets link the real `nsh-extra` Rust crate).
export const Camera = {
  async available(): Promise<boolean> {
    return false;
  },
  async takePhoto(_options?: { maxDimension?: number; quality?: number }): Promise<{
    file: File;
    size: { width: number; height: number };
  } | null> {
    return null;
  },
};

export const Share = {
  async available(): Promise<boolean> {
    return false;
  },
  async show(_content: {
    title?: string;
    text?: string;
    url?: string;
    files?: string[];
  }): Promise<{ action: "shared" | "dismissed"; target: string | null }> {
    return { action: "dismissed", target: null };
  },
};

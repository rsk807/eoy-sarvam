import { File, Paths } from "expo-file-system";

/** Deletes a recording or photo that was only needed for a moment. Files outside the app's cache are not ours. */
export const deleteTempFile = (uri: string) => {
  if (!uri.startsWith(Paths.cache.uri)) {
    return;
  }
  const file = new File(uri);
  if (file.exists) {
    file.delete();
  }
};
